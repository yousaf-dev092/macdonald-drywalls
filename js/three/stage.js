/**
 * Shared WebGL stage: renderer, scene, lights, environment, fog, optional
 * post-processing (bloom + vignette + chromatic aberration), resize handling,
 * an off-screen-aware render loop and full disposal.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CONFIG } from '../config.js';
import { env, observeVisibility, debounce } from '../utils.js';

const LensShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAberration: { value: 0.0009 },
    uVignette: { value: 0.9 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uAberration; uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec2 d = vUv - 0.5;
      float r2 = dot(d, d);
      vec2 off = d * uAberration * (1.0 + r2 * 6.0);
      vec4 c = texture2D(tDiffuse, vUv);
      c.r = texture2D(tDiffuse, vUv + off).r;
      c.b = texture2D(tDiffuse, vUv - off).b;
      float vig = smoothstep(0.95, 0.18, length(d) * uVignette * 1.35);
      c.rgb *= mix(0.55, 1.0, vig);
      gl_FragColor = c;
    }`,
};

export async function createStage(canvas, { post = true, shadows = true, fov = 34, portraitLift = 0, viewShiftX = 0.2, focus = null } = {}) {
  const mobile = env.isMobile;
  const usePost = post && !mobile;
  const useShadows = shadows && !mobile;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !usePost, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.shadowMap.enabled = useShadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const ink = new THREE.Color(CONFIG.colors.ink);
  scene.background = ink;
  scene.fog = new THREE.Fog(ink, 40, 95);

  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 140);

  // Image-based lighting from a procedural studio room (no HDRI download needed)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.45;

  // Three-point lighting
  const hemi = new THREE.HemisphereLight(0xdfe6ff, 0x1a1410, 0.35);
  const key = new THREE.DirectionalLight(0xfff1e0, 1.7);
  key.position.set(9, 11, 7);
  key.castShadow = useShadows;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -6; key.shadow.camera.right = 6;
  key.shadow.camera.top = 6; key.shadow.camera.bottom = -6;
  key.shadow.camera.near = 2; key.shadow.camera.far = 30;
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  key.target.position.set(2.5, 0, 2.5);
  const rim = new THREE.PointLight(CONFIG.colors.gold, 18, 14, 1.6);
  rim.position.set(-1.5, 3.2, 6.5);
  const fill = new THREE.DirectionalLight(0x9fb4ff, 0.35);
  fill.position.set(-6, 4, 10);
  scene.add(hemi, key, key.target, rim, fill);

  // Blueprint grid floor
  const grid = new THREE.GridHelper(60, 60, 0x2a2d32, 0x1c1f23);
  grid.position.y = -0.161;
  grid.material.transparent = true;
  grid.material.opacity = 0.7;
  scene.add(grid);

  // Optional post-processing (loaded on demand to keep the initial payload small)
  let composer = null, bloom = null;
  if (usePost) {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/ShaderPass.js'),
      import('three/addons/postprocessing/OutputPass.js'),
    ]);
    // 4× MSAA render target: the renderer's own antialias is off when post-processing is on
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.5, 0.92);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    composer.addPass(new ShaderPass(LensShader));
  }

  // Sizing: subject sits right of centre on wide screens (copy is on the left)
  const size = { w: 1, h: 1 };
  let viewShift = 0;
  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    size.w = Math.max(1, Math.round(r.width));
    size.h = Math.max(1, Math.round(r.height));
    renderer.setSize(size.w, size.h, false);
    if (composer) composer.setSize(size.w, size.h);
    camera.aspect = size.w / size.h;
    // Keep the horizontal field of view on portrait screens so the room still fits.
    const minAspect = 1.25;
    camera.fov = camera.aspect >= minAspect ? fov
      : Math.min(78, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fov) / 2) * minAspect / camera.aspect)));
    // Optional focus point (e.g. the hero medallion): shift the projection so the
    // camera target lands exactly on it. Otherwise fall back to fixed offsets.
    const f = stage.focus?.();
    stage.focusSize = f?.d || 0;
    let ox, oy;
    if (f) { ox = size.w / 2 - f.x; oy = size.h / 2 - f.y; }
    else {
      // Wide screens: subject right of the copy. Portrait: subject above the copy.
      ox = size.w >= 900 ? -size.w * stage.viewShiftX : 0;
      oy = camera.aspect < 1 ? size.h * stage.portraitLift : 0;
    }
    viewShift = ox;
    if (ox || oy) camera.setViewOffset(size.w, size.h, ox, oy, size.w, size.h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    stage.onResize?.(size);
  }
  const ro = new ResizeObserver(debounce(resize, 80));
  ro.observe(canvas.parentElement);

  // Render loop — only runs while the canvas is (nearly) on screen
  let visible = false, raf = 0, last = performance.now();
  const clock = { t: 0 };
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now; clock.t += dt;
    stage.onFrame?.(dt, clock.t);
    if (composer) composer.render(dt); else renderer.render(scene, camera);
  }
  function start() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function stop() { cancelAnimationFrame(raf); raf = 0; }
  const unobserve = observeVisibility(canvas, (v) => { visible = v; v && !document.hidden ? start() : stop(); });
  const onVis = () => (document.hidden ? stop() : visible && start());
  document.addEventListener('visibilitychange', onVis);

  function renderOnce() { if (composer) composer.render(0); else renderer.render(scene, camera); }

  function dispose() {
    stop(); unobserve(); ro.disconnect();
    document.removeEventListener('visibilitychange', onVis);
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) [].concat(o.material).forEach((m) => { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose(); });
    });
    envTex.dispose(); pmrem.dispose();
    composer?.dispose?.();
    renderer.dispose();
  }

  const stage = { renderer, scene, camera, composer, bloom, size, resize, renderOnce, dispose, onFrame: null, onResize: null, mobile, isVisible: () => visible, portraitLift, viewShiftX, focus, focusSize: 0 };
  resize();
  return stage;
}

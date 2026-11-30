/**
 * WebGL hover distortion for images marked [data-distort].
 * One shared fixed-position canvas is laid over whichever image is hovered;
 * a ripple/displacement shader with a touch of RGB split runs on its texture.
 * Images must be CORS-enabled (crossorigin="anonymous").
 */
import * as THREE from 'three';
import { gsap } from 'gsap';

const frag = /* glsl */`
  uniform sampler2D uTex; uniform vec2 uMouse; uniform float uHover; uniform float uTime;
  uniform vec2 uCover; uniform vec2 uOffset;
  varying vec2 vUv;
  void main() {
    vec2 uv = vUv * uCover + uOffset;            // object-fit: cover
    vec2 c = (uv - 0.5) * (1.0 - 0.06 * uHover) + 0.5; // gentle zoom
    vec2 m = uMouse * uCover + uOffset;
    float d = distance(c, m);
    float ripple = sin(d * 38.0 - uTime * 5.0) * 0.012 * smoothstep(0.45, 0.0, d);
    vec2 dir = normalize(c - m + 1e-4);
    vec2 duv = c + dir * ripple * uHover;
    float shift = 0.006 * uHover * smoothstep(0.5, 0.0, d);
    vec4 col;
    col.r = texture2D(uTex, duv + dir * shift).r;
    col.g = texture2D(uTex, duv).g;
    col.b = texture2D(uTex, duv - dir * shift).b;
    col.a = 1.0;
    gl_FragColor = col;
  }`;

export function initImageDistort(targets) {
  if (!targets.length) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'distort-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1);
  const uniforms = {
    uTex: { value: null }, uMouse: { value: new THREE.Vector2(0.5, 0.5) },
    uHover: { value: 0 }, uTime: { value: 0 },
    uCover: { value: new THREE.Vector2(1, 1) }, uOffset: { value: new THREE.Vector2(0, 0) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, fragmentShader: frag,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }',
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat));

  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  const cache = new Map();
  let active = null, raf = 0, img = null;

  function getTexture(el) {
    const src = el.currentSrc || el.src;
    if (cache.has(src)) return Promise.resolve(cache.get(src));
    return new Promise((res, rej) => loader.load(src, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; cache.set(src, t); res(t); }, undefined, rej));
  }

  function fit(rect) {
    const iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
    const ra = rect.width / rect.height, ia = iw / ih;
    if (ra > ia) { uniforms.uCover.value.set(1, ia / ra); } else { uniforms.uCover.value.set(ra / ia, 1); }
    uniforms.uOffset.value.set((1 - uniforms.uCover.value.x) / 2, (1 - uniforms.uCover.value.y) / 2);
  }

  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (!active) return;
    const r = active.getBoundingClientRect();
    if (canvas._w !== r.width || canvas._h !== r.height) {
      renderer.setSize(r.width, r.height, false);
      canvas.style.width = r.width + 'px'; canvas.style.height = r.height + 'px';
      canvas._w = r.width; canvas._h = r.height; fit(r);
    }
    canvas.style.transform = `translate3d(${r.left}px, ${r.top}px, 0)`;
    uniforms.uTime.value = t / 1000;
    renderer.render(scene, camera);
  }

  async function enter(el, e) {
    const image = el.querySelector('img');
    if (!image || !image.complete) return;
    let tex;
    try { tex = await getTexture(image); } catch { return; }
    active = el; img = image;
    uniforms.uTex.value = tex;
    canvas._w = 0;
    canvas.style.borderRadius = getComputedStyle(el).borderRadius;
    move(el, e);
    if (!raf) raf = requestAnimationFrame(loop);
    gsap.to(canvas, { opacity: 1, duration: 0.25, overwrite: true });
    gsap.to(uniforms.uHover, { value: 1, duration: 0.9, ease: 'expo.out', overwrite: true });
  }
  function leave(el) {
    if (active !== el) return;
    gsap.to(uniforms.uHover, { value: 0, duration: 0.6, ease: 'power3.out', overwrite: true });
    gsap.to(canvas, {
      opacity: 0, duration: 0.45, delay: 0.15, overwrite: true,
      onComplete: () => { if (active === el) { active = null; cancelAnimationFrame(raf); raf = 0; } },
    });
  }
  function move(el, e) {
    if (active !== el || !e) return;
    const r = el.getBoundingClientRect();
    uniforms.uMouse.value.set((e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height);
  }

  targets.forEach((el) => {
    el.addEventListener('pointerenter', (e) => enter(el, e));
    el.addEventListener('pointerleave', () => leave(el));
    el.addEventListener('pointermove', (e) => move(el, e), { passive: true });
  });
  document.documentElement.classList.add('has-distort');

  window.addEventListener('pagehide', (e) => {
    if (e.persisted) return;
    cancelAnimationFrame(raf);
    cache.forEach((t) => t.dispose());
    mat.dispose(); renderer.dispose();
  }, { once: true });
}

/**
 * Hero WebGL scene: the room cutaway assembles on load (framing → board → tape
 * → paint → floor), then idles with mouse parallax and drifting dust motes
 * that part around the cursor.
 */
import * as THREE from 'three';
import { gsap } from 'gsap';
import { createStage } from './stage.js';
import { createRoom } from './room-model.js';
import { CONFIG } from '../config.js';

function createDust(count) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = -4 + Math.random() * 14;
    pos[i * 3 + 1] = Math.random() * 5;
    pos[i * 3 + 2] = -4 + Math.random() * 14;
    seed[i] = Math.random();
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uMouse: { value: new THREE.Vector2(9, 9) },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uColor: { value: new THREE.Color(0xf3cf74) },
    },
    vertexShader: /* glsl */`
      uniform float uTime; uniform vec2 uMouse; uniform float uPixelRatio;
      attribute float aSeed; varying float vAlpha;
      void main() {
        vec3 p = position;
        p.y = mod(p.y + uTime * (0.05 + aSeed * 0.09), 5.0);
        p.x += sin(uTime * 0.3 + aSeed * 40.0) * 0.25;
        p.z += cos(uTime * 0.25 + aSeed * 30.0) * 0.25;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec4 clip = projectionMatrix * mv;
        vec2 ndc = clip.xy / clip.w;
        vec2 away = ndc - uMouse;
        float d = length(away);
        float push = smoothstep(0.28, 0.0, d) * 0.12;
        clip.xy += normalize(away + 1e-4) * push * clip.w;
        gl_Position = clip;
        gl_PointSize = (2.0 + aSeed * 4.0) * uPixelRatio * (6.0 / -mv.z);
        vAlpha = (0.18 + aSeed * 0.5) * smoothstep(0.0, 0.6, p.y) * smoothstep(5.0, 4.0, p.y);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vAlpha;
        gl_FragColor = vec4(uColor, a);
      }`,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  return points;
}

export async function initHeroScene(section) {
  const canvas = section.querySelector('.hero__canvas');
  if (!canvas) return null;

  // Centre the room inside the Greek-key medallion. offsetLeft/Top ignore the ring's
  // CSS translate and its intro scale tween, so this reads the ring's true centre.
  const ring = section.querySelector('.hero__ring');
  const focus = ring ? () => ({ x: ring.offsetLeft, y: ring.offsetTop, d: ring.offsetWidth }) : null;
  const stage = await createStage(canvas, { post: true, shadows: true, fov: 32, portraitLift: 0.3, viewShiftX: 0.23, focus });
  const { scene, camera, mobile } = stage;
  const room = createRoom({ shadows: !mobile });
  scene.add(room.root);

  const dust = createDust(mobile ? 350 : 1400);
  scene.add(dust);

  // Camera rig
  const target = new THREE.Vector3(2.5, 0.55, 2.5);
  const base = new THREE.Spherical().setFromVector3(new THREE.Vector3(10.6, 5.6, 11.4));
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const state = { t: 1, dolly: 1.18 };
  const tmp = new THREE.Vector3();

  // Camera distance so the room fills the medallion's inner circle. Projected size
  // scales with viewport height (landscape) or width (portrait, where the FOV adapts).
  // Constants calibrated visually at 1440×900 and 375×812.
  function fitScale() {
    const d = stage.focusSize, { w, h } = stage.size;
    if (!d) return mobile ? 1.6 : 1.5;
    // stage.js keeps vertical FOV fixed only at aspect >= 1.25; below that it widens with width
    return w / h >= 1.25 ? 1.22 * (h / d) : 1.6 * (w / d);
  }

  function placeCamera(time = 0) {
    const s = base.clone();
    s.radius *= state.dolly * fitScale();
    s.theta += mouse.sx * 0.12 + Math.sin(time * 0.12) * 0.04;
    s.phi += -mouse.sy * 0.06;
    tmp.setFromSpherical(s).add(target);
    camera.position.copy(tmp);
    camera.lookAt(target);
  }

  const onMove = (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    mouse.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    dust.material.uniforms.uMouse.value.set(mouse.x, mouse.y);
  };
  window.addEventListener('pointermove', onMove, { passive: true });

  stage.onFrame = (dt, time) => {
    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 3);
    mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 3);
    dust.material.uniforms.uTime.value = time;
    room.update(state.t);
    placeCamera(time);
  };

  room.update(state.t);
  placeCamera();
  stage.renderOnce();
  section.classList.add('has-webgl');

  // Assembly timeline — started by main.js as soon as the scene is ready
  const tl = gsap.timeline({ paused: true });
  tl.to(state, { t: 7, duration: CONFIG.motion.heroBuildSeconds, ease: 'power2.inOut' }, 0)
    .to(state, { dolly: 1, duration: CONFIG.motion.heroBuildSeconds + 1, ease: 'power3.out' }, 0);

  const dispose = () => {
    window.removeEventListener('pointermove', onMove);
    tl.kill(); room.dispose(); stage.dispose();
  };
  window.addEventListener('pagehide', (e) => { if (!e.persisted) dispose(); });

  return { play: () => tl.play(), timeline: tl, dispose };
}

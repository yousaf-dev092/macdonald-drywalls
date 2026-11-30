/**
 * Scroll-linked process scene. The section is pinned by ScrollTrigger (see
 * modules/process.js); this module just exposes setProgress(t) where t ∈ [0, 7]
 * and flies the camera between one key-frame per stage.
 */
import * as THREE from 'three';
import { createStage } from './stage.js';
import { createRoom } from './room-model.js';
import { easeInOutCubic } from '../utils.js';

// [camera position], [look-at target] — one per stage + final reveal
const KEYS = [
  [[9.0, 6.2, 9.4], [2.6, 0.4, 2.6]],   // 0 demolition — high overview
  [[7.6, 3.1, 8.4], [2.2, 1.3, 1.6]],   // 1 framing
  [[4.4, 1.9, 5.6], [2.2, 1.4, 0.0]],   // 2 insulation — close on back wall
  [[6.6, 2.5, 6.2], [1.6, 1.4, 1.6]],   // 3 drywall
  [[3.3, 1.7, 3.4], [1.3, 1.5, 0.2]],   // 4 taping — tight on seams
  [[7.0, 2.7, 7.4], [2.0, 1.3, 2.0]],   // 5 paint
  [[8.4, 1.5, 6.6], [2.6, 0.5, 2.6]],   // 6 flooring — low & wide
  [[7.8, 3.4, 8.2], [2.4, 1.1, 2.4]],   // 7 finished
].map(([p, t]) => [new THREE.Vector3(...p), new THREE.Vector3(...t)]);

export async function initProcessScene(section) {
  const canvas = section.querySelector('.process__canvas');
  const stage = await createStage(canvas, { post: true, shadows: true, fov: 34 });
  const { scene, camera, mobile } = stage;
  const room = createRoom({ shadows: !mobile });
  scene.add(room.root);

  const state = { target: 0, t: 0 };
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const pos = new THREE.Vector3(), look = new THREE.Vector3();

  function placeCamera() {
    const tt = Math.min(state.t, 6.999);
    const i = Math.floor(tt);
    const f = easeInOutCubic(tt - i);
    pos.lerpVectors(KEYS[i][0], KEYS[i + 1][0], f);
    look.lerpVectors(KEYS[i][1], KEYS[i + 1][1], f);
    pos.sub(look).multiplyScalar(mobile ? 1.25 : 1.3).add(look);
    pos.x += mouse.sx * 0.35; pos.y += mouse.sy * 0.2;
    camera.position.copy(pos);
    camera.lookAt(look);
  }

  const onMove = (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -((e.clientY / window.innerHeight) * 2 - 1);
  };
  window.addEventListener('pointermove', onMove, { passive: true });

  stage.onFrame = (dt) => {
    const k = Math.min(1, dt * 6);           // smooth the scrubbed value
    state.t += (state.target - state.t) * k;
    mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 2.5);
    mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 2.5);
    room.update(state.t);
    placeCamera();
  };

  room.update(0); placeCamera(); stage.renderOnce();

  const dispose = () => { window.removeEventListener('pointermove', onMove); room.dispose(); stage.dispose(); };
  window.addEventListener('pagehide', (e) => { if (!e.persisted) dispose(); });

  return {
    setProgress(t) { state.target = t; },
    jump(t) { state.target = state.t = t; },
    dispose,
  };
}

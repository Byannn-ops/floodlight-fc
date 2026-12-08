// The broadcast camera: a high side-on view (the pitch tilted away), following the ball with a
// little lead, and the projection from pitch metres (x, y, height z) to screen pixels.
import { PITCH } from './config.js';
import { clamp } from './random.js';

export const TILT = 0.72; // how much the pitch's depth is squashed
export const RISE = 0.86; // how tall a metre of height draws

export function createCamera() {
  return { x: PITCH.length / 2, y: PITCH.width / 2, scale: 24, width: 1280, height: 720, shake: 0, zoom: 1 };
}

export function updateCamera(camera, ball, dt, viewMetres = 50) {
  camera.scale = (camera.width / viewMetres) * camera.zoom;
  const leadX = ball.x + ball.vx * 0.35;
  const leadY = ball.y + ball.vy * 0.25 - (ball.z || 0) * 0.3; // the target may be a player, who has no z
  const follow = 1 - Math.exp(-3.2 * dt);
  camera.x += (leadX - camera.x) * follow;
  camera.y += (leadY - camera.y) * follow;
  const halfW = camera.width / camera.scale / 2;
  const halfH = camera.height / camera.scale / TILT / 2;
  camera.x = clamp(camera.x, -PITCH.apron - 6 + halfW, PITCH.length + PITCH.apron + 6 - halfW);
  camera.y = clamp(camera.y, -PITCH.apron - 3 + halfH * 0.7, PITCH.width + PITCH.apron + 4 - halfH);
  if (halfW * 2 > PITCH.length + PITCH.apron * 2 + 12) camera.x = PITCH.length / 2;
  camera.shake = Math.max(0, camera.shake - dt * 2.5);
}

export function snapCamera(camera, x, y) {
  camera.x = x;
  camera.y = y;
}

/** World metres to screen pixels. */
export function project(camera, x, y, z = 0) {
  const shakeX = camera.shake ? Math.sin(performance.now() * 0.07) * camera.shake * 6 : 0;
  const shakeY = camera.shake ? Math.cos(performance.now() * 0.09) * camera.shake * 5 : 0;
  return {
    x: (x - camera.x) * camera.scale + camera.width / 2 + shakeX,
    y: ((y - camera.y) * TILT - z * RISE) * camera.scale + camera.height / 2 + shakeY,
  };
}

/** Screen pixels to a ground point in world metres. */
export function unproject(camera, sx, sy) {
  return {
    x: (sx - camera.width / 2) / camera.scale + camera.x,
    y: (sy - camera.height / 2) / camera.scale / TILT + camera.y,
  };
}

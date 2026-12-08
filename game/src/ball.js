// The ball: flight with gravity, bounce and curl, rolling friction, dribbling at a player's feet,
// and the goal frame (posts, crossbar and net) it can strike.
import { BALL, PITCH } from './config.js';

export function createBall() {
  return {
    x: PITCH.length / 2, y: PITCH.width / 2, z: 0,
    vx: 0, vy: 0, vz: 0,
    spin: 0, // sideways curl, metres per second squared at full pace
    owner: null,
    lastTouch: null,
    kickedBy: null,
    kickCooldown: 0,
    roll: 0, // the panels' turn, for drawing
    inNet: false,
    trail: [],
  };
}

export function placeBall(ball, x, y) {
  ball.x = x; ball.y = y; ball.z = 0;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.spin = 0; ball.owner = null; ball.inNet = false;
  ball.trail.length = 0;
}

/** Strike the ball from where it lies toward a ground direction, with lift and curl. */
export function kickBall(ball, player, dirX, dirY, speed, lift, curl = 0) {
  const length = Math.hypot(dirX, dirY) || 1;
  ball.owner = null;
  ball.vx = (dirX / length) * speed;
  ball.vy = (dirY / length) * speed;
  ball.vz = lift;
  ball.z = Math.max(ball.z, 0.05);
  ball.spin = curl;
  ball.lastTouch = player;
  ball.kickedBy = player;
  ball.kickCooldown = 0.28;
  ball.serial = (ball.serial || 0) + 1;
}

export const ballSpeed = (ball) => Math.hypot(ball.vx, ball.vy);

const POSTS = [
  [0, PITCH.width / 2 - PITCH.goalHalfWidth],
  [0, PITCH.width / 2 + PITCH.goalHalfWidth],
  [PITCH.length, PITCH.width / 2 - PITCH.goalHalfWidth],
  [PITCH.length, PITCH.width / 2 + PITCH.goalHalfWidth],
];
const POST_RADIUS = 0.12;

/** Advance the ball one step. Returns a set of event names: bounce, post, net. */
export function stepBall(ball, dt) {
  const events = [];
  ball.kickCooldown = Math.max(0, ball.kickCooldown - dt);

  if (ball.owner) {
    const owner = ball.owner;
    const tx = owner.x + owner.faceX * 0.78;
    const ty = owner.y + owner.faceY * 0.78;
    ball.vx = (tx - ball.x) / dt * 0.35 + owner.vx * 0.65;
    ball.vy = (ty - ball.y) / dt * 0.35 + owner.vy * 0.65;
    ball.x += (tx - ball.x) * 0.35;
    ball.y += (ty - ball.y) * 0.35;
    ball.z = 0; ball.vz = 0;
    ball.roll += Math.hypot(owner.vx, owner.vy) * dt * 2.2;
    return events;
  }

  // Curl: a sideways push, strongest while the ball is quick and in the air.
  if (ball.spin !== 0) {
    const speed = ballSpeed(ball) || 1;
    const nx = -ball.vy / speed;
    const ny = ball.vx / speed;
    const airborne = ball.z > 0.05 ? 1 : 0.35;
    ball.vx += nx * ball.spin * airborne * dt;
    ball.vy += ny * ball.spin * airborne * dt;
    ball.spin *= Math.exp(-1.4 * dt);
  }

  const prevX = ball.x;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.vz -= BALL.gravity * dt;
  ball.z += ball.vz * dt;

  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -2.2) {
      ball.vz = -ball.vz * BALL.bounce;
      ball.vx *= 0.86; ball.vy *= 0.86;
      events.push('bounce');
    } else {
      ball.vz = 0;
    }
  }

  const drag = ball.z > 0.05 ? BALL.airDrag : BALL.groundFriction;
  const keep = Math.exp(-drag * dt);
  ball.vx *= keep;
  ball.vy *= keep;
  const speed = ballSpeed(ball);
  if (ball.z === 0 && speed < 0.25) { ball.vx = 0; ball.vy = 0; }
  ball.roll += speed * dt * 2.2;

  // Posts.
  if (ball.z < PITCH.goalHeight + BALL.radius) {
    for (const [px, py] of POSTS) {
      const dx = ball.x - px;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      const reach = POST_RADIUS + BALL.radius;
      if (d < reach && d > 0) {
        const nx = dx / d;
        const ny = dy / d;
        const along = ball.vx * nx + ball.vy * ny;
        if (along < 0) {
          ball.vx -= 1.7 * along * nx;
          ball.vy -= 1.7 * along * ny;
          ball.x = px + nx * reach;
          ball.y = py + ny * reach;
          ball.spin = 0;
          events.push('post');
        }
      }
    }
  }

  // Crossbar: crossing either goal line between the posts at bar height.
  const cy = PITCH.width / 2;
  for (const lineX of [0, PITCH.length]) {
    const crossed = (prevX - lineX) * (ball.x - lineX) <= 0 && prevX !== ball.x;
    if (crossed && Math.abs(ball.y - cy) < PITCH.goalHalfWidth && Math.abs(ball.z - PITCH.goalHeight) < 0.24) {
      ball.vx = -ball.vx * 0.55;
      ball.vz = ball.z < PITCH.goalHeight ? -Math.abs(ball.vz) - 1 : Math.abs(ball.vz) + 2;
      ball.x = prevX;
      ball.spin = 0;
      events.push('post');
    }
  }

  // The net: once inside a goal the ball is caught by its back, sides and roof.
  for (const side of [-1, 1]) {
    const lineX = side < 0 ? 0 : PITCH.length;
    const depth = (ball.x - lineX) * side; // > 0 behind the line
    if (depth > 0 && depth < PITCH.goalDepth + 1 && Math.abs(ball.y - cy) < PITCH.goalHalfWidth && ball.z < PITCH.goalHeight) {
      if (!ball.inNet) events.push('net');
      ball.inNet = true;
      if (depth > PITCH.goalDepth - BALL.radius) {
        ball.x = lineX + side * (PITCH.goalDepth - BALL.radius);
        ball.vx *= -0.15;
        ball.vy *= 0.5;
      }
      const sideLimit = PITCH.goalHalfWidth - BALL.radius;
      if (Math.abs(ball.y - cy) > sideLimit) {
        ball.y = cy + Math.sign(ball.y - cy) * sideLimit;
        ball.vy *= -0.2;
      }
    }
  }

  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 10) ball.trail.shift();
  return events;
}

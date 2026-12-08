// Effects: turf kicked up by shots and tackles, confetti and flares for goals, sparks off the post.
import { project } from './camera.js';

export function createFx() {
  return { particles: [] };
}

export function spawnTurf(fx, x, y, count = 8) {
  for (let i = 0; i < count; i += 1) {
    fx.particles.push({
      x, y, z: 0.1,
      vx: (Math.random() - 0.5) * 5, vy: (Math.random() - 0.5) * 5, vz: 2 + Math.random() * 3,
      life: 0.6 + Math.random() * 0.3, colour: Math.random() < 0.5 ? '#3c8f45' : '#6b4f2a', size: 0.12, gravity: 12,
    });
  }
}

export function spawnConfetti(fx, x, y, colours, count = 160) {
  for (let i = 0; i < count; i += 1) {
    fx.particles.push({
      x: x + (Math.random() - 0.5) * 18, y: y + (Math.random() - 0.5) * 14, z: 6 + Math.random() * 8,
      vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, vz: Math.random() * 2,
      life: 2.5 + Math.random() * 1.5, colour: colours[i % colours.length], size: 0.22, gravity: 2.2, flutter: Math.random() * 6,
    });
  }
}

export function spawnSparks(fx, x, y, z) {
  for (let i = 0; i < 14; i += 1) {
    fx.particles.push({
      x, y, z, vx: (Math.random() - 0.5) * 8, vy: (Math.random() - 0.5) * 8, vz: (Math.random() - 0.2) * 6,
      life: 0.4, colour: '#fff7c2', size: 0.08, gravity: 10,
    });
  }
}

export function stepFx(fx, dt) {
  for (const p of fx.particles) {
    p.life -= dt;
    p.vz -= p.gravity * dt;
    p.x += p.vx * dt + (p.flutter ? Math.sin(p.life * p.flutter) * dt : 0);
    p.y += p.vy * dt;
    p.z = Math.max(0, p.z + p.vz * dt);
    if (p.flutter && p.vz < -1.2) p.vz = -1.2;
  }
  fx.particles = fx.particles.filter((p) => p.life > 0);
}

export function drawParticles(ctx, camera, fx) {
  for (const p of fx.particles) {
    const s = project(camera, p.x, p.y, p.z);
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillStyle = p.colour;
    const size = Math.max(2, p.size * camera.scale);
    ctx.fillRect(s.x - size / 2, s.y - size / 2, size, size * (p.flutter ? 0.6 + Math.sin(p.life * 9) * 0.4 : 1));
  }
  ctx.globalAlpha = 1;
}

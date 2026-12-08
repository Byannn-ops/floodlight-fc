// A footballer: running with acceleration and stamina, facing, sliding tackles, and the passes and
// shots any player (human or AI) can strike.
import { BALL, PITCH, PLAYER, FORMATION } from './config.js';
import { kickBall } from './ball.js';
import { clamp } from './random.js';

export function createPlayer(team, slot, profile) {
  return {
    team, slot,
    role: FORMATION[slot].role,
    name: profile.name, short: profile.short, number: profile.number,
    skin: profile.skin, hair: profile.hair,
    pace: profile.pace, shooting: profile.shooting,
    x: 0, y: 0, vx: 0, vy: 0,
    faceX: 1, faceY: 0,
    wantX: 0, wantY: 0, wantSprint: false,
    stamina: 1,
    slide: 0, slideX: 0, slideY: 0,
    stunned: 0,
    tackleCooldown: 0,
    stride: Math.random() * 6,
    holding: 0, // keeper with the ball in hand
    human: false,
  };
}

/** Top running speed now, with stamina and pace. */
export function topSpeed(player, sprinting, aiScale = 1) {
  const tired = player.stamina < PLAYER.tiredBelow ? 0.82 : 1;
  const base = sprinting && player.stamina > 0.03 ? PLAYER.sprint : PLAYER.jog;
  return base * player.pace * tired * aiScale;
}

/** Move one step toward the wanted velocity (wantX/wantY as a direction scaled 0..1). */
export function stepPlayer(player, dt, aiScale) {
  player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  if (player.stunned > 0) {
    player.stunned -= dt;
    player.vx *= Math.exp(-6 * dt);
    player.vy *= Math.exp(-6 * dt);
  } else if (player.slide > 0) {
    player.slide -= dt;
    const t = player.slide / PLAYER.slideTime;
    player.vx = player.slideX * PLAYER.slideSpeed * t;
    player.vy = player.slideY * PLAYER.slideSpeed * t;
    if (player.slide <= 0) player.stunned = 0.35;
  } else {
    const sprinting = player.wantSprint && Math.hypot(player.wantX, player.wantY) > 0.1;
    const speed = topSpeed(player, sprinting, aiScale);
    const targetVX = player.wantX * speed;
    const targetVY = player.wantY * speed;
    const dvx = targetVX - player.vx;
    const dvy = targetVY - player.vy;
    const dv = Math.hypot(dvx, dvy);
    const maxChange = PLAYER.accel * dt;
    if (dv > maxChange) {
      player.vx += (dvx / dv) * maxChange;
      player.vy += (dvy / dv) * maxChange;
    } else {
      player.vx = targetVX;
      player.vy = targetVY;
    }
    if (sprinting) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * dt);
    else player.stamina = Math.min(1, player.stamina + PLAYER.staminaRegen * dt * (Math.hypot(player.vx, player.vy) < 3 ? 1.8 : 1));
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = clamp(player.x, -PITCH.apron + 1, PITCH.length + PITCH.apron - 1);
  player.y = clamp(player.y, -PITCH.apron + 1.5, PITCH.width + PITCH.apron - 1.5);
  const moving = Math.hypot(player.vx, player.vy);
  if (moving > 0.4 && player.slide <= 0) {
    // Turn toward the run, quickly but not instantly.
    const fx = player.vx / moving;
    const fy = player.vy / moving;
    const turn = 1 - Math.exp(-14 * dt);
    player.faceX += (fx - player.faceX) * turn;
    player.faceY += (fy - player.faceY) * turn;
    const f = Math.hypot(player.faceX, player.faceY) || 1;
    player.faceX /= f; player.faceY /= f;
  }
  player.stride += moving * dt * 1.9;
}

export function startSlide(player, dirX, dirY) {
  if (player.slide > 0 || player.stunned > 0 || player.tackleCooldown > 0) return false;
  const length = Math.hypot(dirX, dirY) || 1;
  player.slide = PLAYER.slideTime;
  player.slideX = dirX / length;
  player.slideY = dirY / length;
  player.faceX = player.slideX;
  player.faceY = player.slideY;
  player.tackleCooldown = 1.1;
  player.stamina = Math.max(0, player.stamina - 0.06);
  return true;
}

/** Ground pass that leads a moving receiver: pace rises with distance. */
export function passTo(ball, passer, receiver) {
  const dx0 = receiver.x - ball.x;
  const dy0 = receiver.y - ball.y;
  const d0 = Math.hypot(dx0, dy0);
  const speed = clamp(BALL.passSpeedMin + d0 * 0.42, BALL.passSpeedMin, BALL.passSpeedMax);
  const lead = clamp(d0 / speed, 0, 1.2) * 0.85;
  const tx = receiver.x + receiver.vx * lead;
  const ty = receiver.y + receiver.vy * lead;
  kickBall(ball, passer, tx - ball.x, ty - ball.y, speed, 0.6, 0);
}

/** A lofted ball into space ahead of a runner. */
export function lobTo(ball, passer, tx, ty) {
  const d = Math.hypot(tx - ball.x, ty - ball.y);
  const speed = clamp(9 + d * 0.38, 11, 24);
  const flight = d / speed;
  kickBall(ball, passer, tx - ball.x, ty - ball.y, speed, clamp(flight * 8.5, 5, 12), 0);
}

/** A shot at a target point on the goal line; power 0..1 sets pace and rise. */
export function shootAt(ball, shooter, tx, ty, power, curl) {
  const speed = BALL.shotSpeedMin + (BALL.shotSpeedMax - BALL.shotSpeedMin) * power * shooter.shooting;
  const lift = 1.2 + power * power * 5.5;
  kickBall(ball, shooter, tx - ball.x, ty - ball.y, speed, lift, curl);
}

/**
 * The best teammate to pass to in a direction: the one nearest the aim line, favouring those
 * further forward and with no opponent on the line.
 */
export function pickReceiver(passer, teammates, opponents, dirX, dirY, minCos = 0.35) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === passer) continue;
    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const d = Math.hypot(dx, dy);
    if (d < 2.5 || d > 45) continue;
    const cos = (dx * dirX + dy * dirY) / d;
    if (cos < minCos) continue;
    let blocked = 0;
    for (const foe of opponents) {
      const t = clamp(((foe.x - passer.x) * dx + (foe.y - passer.y) * dy) / (d * d), 0, 1);
      const px = passer.x + dx * t;
      const py = passer.y + dy * t;
      if (Math.hypot(foe.x - px, foe.y - py) < 1.6) blocked += 1;
    }
    const score = cos * 3 - d * 0.03 - blocked * 1.2;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

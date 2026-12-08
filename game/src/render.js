// Drawing the match: goals with nets, players in their kits, the ball with its shadow and trail,
// the human's marker and the floodlight glow. Everything is depth-sorted by pitch y.
import { PITCH, BALL } from './config.js';
import { project } from './camera.js';
import { drawStadium, drawCrowd } from './stadium.js';
import { drawParticles } from './fx.js';

function drawGoalBack(ctx, camera, lineX, side) {
  const cy = PITCH.width / 2;
  const hw = PITCH.goalHalfWidth;
  const h = PITCH.goalHeight;
  const back = lineX + side * PITCH.goalDepth;
  ctx.strokeStyle = 'rgba(235,240,255,0.55)';
  ctx.lineWidth = 1;
  // Net: back wall, roof and side panels as a mesh.
  const mesh = (a, b, c, d, n, m) => {
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const p = project(camera, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
      const q = project(camera, d.x + (c.x - d.x) * t, d.y + (c.y - d.y) * t, d.z + (c.z - d.z) * t);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
    for (let j = 0; j <= m; j += 1) {
      const t = j / m;
      const p = project(camera, a.x + (d.x - a.x) * t, a.y + (d.y - a.y) * t, a.z + (d.z - a.z) * t);
      const q = project(camera, b.x + (c.x - b.x) * t, b.y + (c.y - b.y) * t, b.z + (c.z - b.z) * t);
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
    }
  };
  const P = (x, y, z) => ({ x, y, z });
  mesh(P(back, cy - hw, 0), P(back, cy + hw, 0), P(back, cy + hw, h * 0.85), P(back, cy - hw, h * 0.85), 18, 6);
  mesh(P(lineX, cy - hw, h), P(lineX, cy + hw, h), P(back, cy + hw, h * 0.85), P(back, cy - hw, h * 0.85), 18, 4);
  mesh(P(lineX, cy - hw, 0), P(back, cy - hw, 0), P(back, cy - hw, h * 0.85), P(lineX, cy - hw, h), 4, 6);
}

function drawGoalFrame(ctx, camera, lineX, side) {
  const cy = PITCH.width / 2;
  const hw = PITCH.goalHalfWidth;
  const h = PITCH.goalHeight;
  const back = lineX + side * PITCH.goalDepth;
  const a = project(camera, lineX, cy - hw, 0);
  const b = project(camera, lineX, cy - hw, h);
  const c = project(camera, lineX, cy + hw, h);
  const d = project(camera, lineX, cy + hw, 0);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = Math.max(3, camera.scale * 0.2);
  ctx.beginPath(); ctx.moveTo(a.x + 2, a.y + 2); ctx.lineTo(b.x + 2, b.y + 2); ctx.lineTo(c.x + 2, c.y + 2); ctx.lineTo(d.x + 2, d.y + 2); ctx.stroke();
  ctx.strokeStyle = '#f7f9ff';
  ctx.lineWidth = Math.max(3, camera.scale * 0.22);
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.stroke();
  // The far side panel of the net, in front of the back.
  ctx.strokeStyle = 'rgba(235,240,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i += 1) {
    const t = i / 4;
    const p = project(camera, lineX + (back - lineX) * t, cy + hw, 0);
    const q = project(camera, lineX + (back - lineX) * t, cy + hw, h - (h * 0.15) * t);
    ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
  }
  const corner = project(camera, back, cy + hw, h * 0.85);
  const cornerLow = project(camera, back, cy + hw, 0);
  ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(corner.x, corner.y); ctx.lineTo(cornerLow.x, cornerLow.y); ctx.lineTo(d.x, d.y); ctx.stroke();
}

function drawCornerFlags(ctx, camera, match) {
  for (const x of [0, PITCH.length]) {
    for (const y of [0, PITCH.width]) {
      const base = project(camera, x, y, 0);
      const top = project(camera, x, y, 1.5);
      ctx.strokeStyle = '#e8e8e8';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y); ctx.stroke();
      const wave = Math.sin(match.time * 6 + x + y) * 0.15;
      ctx.fillStyle = '#ffdf3d';
      ctx.beginPath();
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(top.x + camera.scale * 0.55, top.y + camera.scale * (0.15 + wave));
      ctx.lineTo(top.x, top.y + camera.scale * 0.35);
      ctx.fill();
    }
  }
}

function shadow(ctx, camera, x, y, rx, alpha) {
  const p = project(camera, x, y, 0);
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(p.x + camera.scale * 0.18, p.y + camera.scale * 0.05, rx * camera.scale, rx * camera.scale * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** One footballer, standing at (x, y): legs, shorts, shirt with number, arms, head. */
function drawPlayer(ctx, camera, player, team, highlight) {
  const s = camera.scale;
  const club = team.club;
  const keeper = player.slot === 0;
  const shirt = keeper ? club.keeper : club.shirt;
  const foot = project(camera, player.x, player.y, 0);
  const speed = Math.hypot(player.vx, player.vy);
  const swing = Math.sin(player.stride * 2.2) * Math.min(1, speed / 6);
  const facingUp = player.faceY < -0.35;
  const sideways = player.faceX;
  ctx.save();
  ctx.translate(foot.x, foot.y);
  if (player.slide > 0) {
    // Sliding: drawn lying along the slide.
    ctx.rotate(Math.atan2(player.slideY * 0.7, player.slideX) + (player.slideX > 0 ? -0.2 : 0.2));
    ctx.fillStyle = club.shorts; ctx.fillRect(-0.2 * s, -0.25 * s, 0.6 * s, 0.4 * s);
    ctx.fillStyle = shirt; ctx.fillRect(-0.9 * s, -0.3 * s, 0.75 * s, 0.5 * s);
    ctx.fillStyle = player.skin; ctx.fillRect(0.35 * s, -0.12 * s, 0.55 * s, 0.16 * s);
    ctx.beginPath(); ctx.arc(-1.0 * s, -0.05 * s, 0.17 * s, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  const lean = player.stunned > 0 ? 0.25 * Math.sign(sideways || 1) : sideways * Math.min(1, speed / 8) * 0.12;
  ctx.rotate(lean);
  const R = 0.86; // matches the camera's height factor
  const legH = 0.82 * R * s;
  const hip = -legH;
  // Legs and boots.
  ctx.strokeStyle = player.skin;
  ctx.lineWidth = Math.max(2, 0.14 * s);
  ctx.lineCap = 'round';
  for (const leg of [-1, 1]) {
    const kick = swing * leg * 0.32 * s;
    ctx.beginPath(); ctx.moveTo(leg * 0.1 * s, hip); ctx.lineTo(leg * 0.1 * s + kick, -0.08 * s); ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.fillRect(leg * 0.1 * s + kick - 0.1 * s, -0.12 * s, 0.22 * s, 0.12 * s);
  }
  // Socks.
  ctx.strokeStyle = keeper ? '#222' : club.trim;
  for (const leg of [-1, 1]) {
    const kick = swing * leg * 0.32 * s;
    ctx.beginPath(); ctx.moveTo(leg * 0.1 * s + kick * 0.55, hip * 0.45); ctx.lineTo(leg * 0.1 * s + kick, -0.1 * s); ctx.stroke();
  }
  // Shorts.
  ctx.fillStyle = club.shorts;
  ctx.fillRect(-0.24 * s, hip - 0.22 * s, 0.48 * s, 0.3 * s);
  // Shirt.
  const shoulder = hip - 0.62 * s;
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.moveTo(-0.26 * s, hip - 0.18 * s);
  ctx.lineTo(-0.3 * s, shoulder + 0.06 * s);
  ctx.quadraticCurveTo(0, shoulder - 0.06 * s, 0.3 * s, shoulder + 0.06 * s);
  ctx.lineTo(0.26 * s, hip - 0.18 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(0.06 * s, shoulder + 0.08 * s, 0.2 * s, 0.4 * s);
  // Trim band.
  ctx.fillStyle = keeper ? '#1b1b1b' : club.trim;
  ctx.fillRect(-0.3 * s, shoulder + 0.02 * s, 0.6 * s, 0.07 * s);
  // Arms.
  ctx.strokeStyle = shirt;
  ctx.lineWidth = Math.max(2, 0.13 * s);
  for (const arm of [-1, 1]) {
    const reach = keeper && player.holding > 0 ? -0.25 : swing * -arm * 0.25;
    ctx.beginPath();
    ctx.moveTo(arm * 0.28 * s, shoulder + 0.08 * s);
    ctx.lineTo(arm * 0.36 * s + reach * s, shoulder + 0.45 * s);
    ctx.stroke();
  }
  // Number on the back, or a stripe on the front.
  if (facingUp || Math.abs(sideways) < 0.4) {
    ctx.fillStyle = keeper ? '#111' : club.trim;
    ctx.font = `bold ${Math.round(0.34 * s)}px "Trebuchet MS", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), 0, shoulder + 0.3 * s);
  }
  // Head and hair.
  const headY = shoulder - 0.2 * s;
  ctx.fillStyle = player.skin;
  ctx.beginPath(); ctx.arc(sideways * 0.03 * s, headY, 0.19 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = player.hair;
  ctx.beginPath();
  if (facingUp) ctx.arc(sideways * 0.03 * s, headY, 0.19 * s, 0, Math.PI * 2);
  else ctx.arc(sideways * 0.03 * s, headY - 0.04 * s, 0.19 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (highlight) {
    const top = project(camera, player.x, player.y, 2.35);
    ctx.fillStyle = highlight;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y + 0.32 * s);
    ctx.lineTo(top.x - 0.25 * s, top.y);
    ctx.lineTo(top.x + 0.25 * s, top.y);
    ctx.fill();
    ctx.font = `bold ${Math.max(11, Math.round(0.42 * s))}px "Trebuchet MS", Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.strokeText(player.short, top.x, top.y - 2);
    ctx.fillStyle = '#fff';
    ctx.fillText(player.short, top.x, top.y - 2);
  }
}

function drawRing(ctx, camera, player, colour, stamina) {
  const p = project(camera, player.x, player.y, 0);
  const s = camera.scale;
  ctx.strokeStyle = colour;
  ctx.lineWidth = Math.max(2, 0.12 * s);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, 0.75 * s, 0.32 * s, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (stamina !== undefined) {
    // Stamina arc under the ring.
    ctx.strokeStyle = stamina < 0.25 ? '#ff5b4a' : stamina < 0.55 ? '#ffc93c' : '#5cff8d';
    ctx.lineWidth = Math.max(3, 0.16 * s);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 0.95 * s, 0.42 * s, 0, Math.PI * 0.15, Math.PI * 0.15 + Math.PI * 0.7 * stamina);
    ctx.stroke();
  }
}

function drawBall(ctx, camera, ball) {
  const s = camera.scale;
  const r = Math.max(4.5, BALL.radius * 1.35 * s) * (1 + ball.z * 0.04);
  // Trail at speed.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 12 && ball.trail.length > 2) {
    for (let i = 0; i < ball.trail.length - 1; i += 1) {
      const t = ball.trail[i];
      const p = project(camera, t.x, t.y, t.z + BALL.radius);
      ctx.fillStyle = `rgba(255,255,255,${(i / ball.trail.length) * 0.35})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, r * (0.4 + (i / ball.trail.length) * 0.5), 0, Math.PI * 2); ctx.fill();
    }
  }
  const p = project(camera, ball.x, ball.y, ball.z + BALL.radius);
  ctx.save();
  ctx.translate(p.x, p.y);
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(1, '#c9ced8');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.clip();
  // Rolling panels.
  ctx.fillStyle = '#1d2230';
  const turn = ball.roll;
  for (let i = 0; i < 5; i += 1) {
    const a = turn + (i * Math.PI * 2) / 5;
    const px = Math.cos(a) * r * 0.62;
    const py = Math.sin(a * 0.7 + turn * 0.3) * r * 0.62;
    ctx.beginPath(); ctx.arc(px, py, r * 0.26, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#e8414a';
  ctx.beginPath(); ctx.arc(Math.cos(turn * 0.8) * r * 0.1, Math.sin(turn * 0.8) * r * 0.1, r * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke();
}

/** Draw the whole scene for this frame. */
export function renderScene(ctx, view) {
  const { camera, match, baked, fans, fx, controls } = view;
  ctx.fillStyle = '#0b101c';
  ctx.fillRect(0, 0, camera.width, camera.height);
  drawStadium(ctx, camera, baked);
  const roarFor = match.phase === 'goal' ? (match.goalTeam === 0 ? (match.teams[0].dir > 0 || true ? 0 : 1) : 1) : -1;
  drawCrowd(ctx, camera, fans, match.time, match.excitement, roarFor);

  const sides = [[0, -1], [PITCH.length, 1]];
  for (const [x, side] of sides) drawGoalBack(ctx, camera, x, side);

  // Shadows first, then everything upright in depth order.
  for (const team of match.teams) for (const p of team.players) shadow(ctx, camera, p.x, p.y, 0.45, 0.3);
  const b = match.ball;
  shadow(ctx, camera, b.x, b.y, 0.25 + b.z * 0.02, Math.max(0.12, 0.4 - b.z * 0.05));

  const me = match.controlled;
  if (me) drawRing(ctx, camera, me, '#ffe14d', me.stamina);
  if (b.owner && b.owner !== me) drawRing(ctx, camera, b.owner, match.teams[b.owner.team].club.trim);

  const items = [];
  for (const team of match.teams) for (const p of team.players) items.push({ y: p.y, draw: () => drawPlayer(ctx, camera, p, team, p === me ? '#ffe14d' : null) });
  items.push({ y: b.y + 0.05, draw: () => drawBall(ctx, camera, b) });
  for (const [x, side] of sides) items.push({ y: PITCH.width / 2 + PITCH.goalHalfWidth, draw: () => drawGoalFrame(ctx, camera, x, side) });
  items.sort((a, c) => a.y - c.y);
  for (const item of items) item.draw();
  drawCornerFlags(ctx, camera, match);

  // Shot charge meter over the shooter.
  if (controls && controls.state.charging && me) {
    const top = project(camera, me.x, me.y, 2.9);
    const w = camera.scale * 1.8;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(top.x - w / 2 - 2, top.y - 2, w + 4, 10);
    const c = controls.state.charge;
    ctx.fillStyle = c > 0.92 ? '#ff4d4d' : c > 0.6 ? '#ffb02e' : '#5cff8d';
    ctx.fillRect(top.x - w / 2, top.y, w * c, 6);
  }

  drawParticles(ctx, camera, fx);

  // Floodlight vignette.
  const g = ctx.createRadialGradient(camera.width / 2, camera.height * 0.55, camera.height * 0.35, camera.width / 2, camera.height * 0.55, camera.width * 0.75);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,10,0.45)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, camera.width, camera.height);
}

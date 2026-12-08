// The stadium, drawn once into a big offscreen canvas: mown grass, every pitch marking, the ad
// boards and the stands. The crowd is drawn live on top so it can jump when a goal goes in.
import { PITCH } from './config.js';
import { TILT, RISE, project } from './camera.js';
import { makeRandom } from './random.js';

const PX = 24; // baked pixels per metre
const MIN_X = -PITCH.apron - 16;
const MAX_X = PITCH.length + PITCH.apron + 16;
const MIN_Y = -PITCH.apron - 18;
const MAX_Y = PITCH.width + PITCH.apron + 10;
const ADS = ['KICKFIZZ', 'VOLTA BOOTS', 'NIGHTOWL RADIO', 'GRASSHOPPER TYRES', 'MOONPIE BAKERY', 'FLOODLIGHT CUP', 'BRISK MINTS', 'ORBIT TELECOM'];

function grassPattern(ctx) {
  const random = makeRandom(7);
  for (let index = 0; index < 9000; index += 1) {
    const x = MIN_X + random() * (MAX_X - MIN_X);
    const y = -PITCH.apron + random() * (PITCH.width + PITCH.apron * 2);
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, y, 0.08 + random() * 0.15, 0.25 + random() * 0.3);
  }
}

function pitchMarkings(ctx) {
  const L = PITCH.length;
  const W = PITCH.width;
  const cy = W / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 0.14;
  ctx.strokeRect(0, 0, L, W);
  ctx.beginPath(); ctx.moveTo(L / 2, 0); ctx.lineTo(L / 2, W); ctx.stroke();
  ctx.beginPath(); ctx.arc(L / 2, cy, PITCH.circle, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(L / 2, cy, 0.25, 0, Math.PI * 2); ctx.fill();
  for (const side of [0, 1]) {
    const gx = side ? L : 0;
    const s = side ? -1 : 1;
    ctx.strokeRect(side ? L - PITCH.boxDepth : 0, cy - PITCH.boxHalfWidth, PITCH.boxDepth, PITCH.boxHalfWidth * 2);
    ctx.strokeRect(side ? L - PITCH.sixDepth : 0, cy - PITCH.sixHalfWidth, PITCH.sixDepth, PITCH.sixHalfWidth * 2);
    ctx.beginPath(); ctx.arc(gx + s * PITCH.spot, cy, 0.22, 0, Math.PI * 2); ctx.fill();
    // The D: the arc of the centre-circle radius around the spot, outside the box.
    const edge = Math.acos((PITCH.boxDepth - PITCH.spot) / PITCH.circle);
    ctx.beginPath();
    if (side) ctx.arc(gx + s * PITCH.spot, cy, PITCH.circle, Math.PI - edge, Math.PI + edge);
    else ctx.arc(gx + s * PITCH.spot, cy, PITCH.circle, -edge, edge);
    ctx.stroke();
    for (const corner of [0, W]) {
      ctx.beginPath();
      ctx.arc(gx, corner, 1, side ? (corner ? Math.PI : Math.PI / 2) : (corner ? -Math.PI / 2 : 0), side ? (corner ? Math.PI * 1.5 : Math.PI) : (corner ? 0 : Math.PI / 2));
      ctx.stroke();
    }
  }
}

/** Bake the static stadium. Returns the canvas and its origin. */
export function bakeStadium() {
  const width = Math.ceil((MAX_X - MIN_X) * PX);
  const height = Math.ceil((MAX_Y - MIN_Y) * TILT * PX);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  // Night sky and the concrete bowl.
  ctx.fillStyle = '#0c1220';
  ctx.fillRect(0, 0, width, height);

  // Ground plane in world metres, depth squashed.
  ctx.setTransform(PX, 0, 0, PX * TILT, -MIN_X * PX, -MIN_Y * PX * TILT);
  ctx.fillStyle = '#2a7a3b';
  ctx.fillRect(-PITCH.apron, -PITCH.apron, PITCH.length + PITCH.apron * 2, PITCH.width + PITCH.apron * 2);
  // Mowing stripes, across and along.
  for (let x = -PITCH.apron, index = 0; x < PITCH.length + PITCH.apron; x += 6, index += 1) {
    ctx.fillStyle = index % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, -PITCH.apron, 6, PITCH.width + PITCH.apron * 2);
  }
  for (let y = 0, index = 0; y < PITCH.width; y += 10, index += 1) {
    if (index % 2) { ctx.fillStyle = 'rgba(255,255,255,0.025)'; ctx.fillRect(0, y, PITCH.length, 10); }
  }
  grassPattern(ctx);
  // Worn goalmouths.
  for (const gx of [1.5, PITCH.length - 1.5]) {
    const g = ctx.createRadialGradient(gx, PITCH.width / 2, 0.5, gx, PITCH.width / 2, 6);
    g.addColorStop(0, 'rgba(120,96,50,0.35)');
    g.addColorStop(1, 'rgba(120,96,50,0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx - 6, PITCH.width / 2 - 6, 12, 12);
  }
  pitchMarkings(ctx);

  // Track around the grass.
  ctx.fillStyle = '#3c4152';
  ctx.fillRect(MIN_X, -PITCH.apron - 3, MAX_X - MIN_X, 3);
  ctx.fillRect(MIN_X, PITCH.width + PITCH.apron, MAX_X - MIN_X, 3);
  ctx.fillRect(-PITCH.apron - 3, -PITCH.apron - 3, 3, PITCH.width + PITCH.apron * 2 + 6);
  ctx.fillRect(PITCH.length + PITCH.apron, -PITCH.apron - 3, 3, PITCH.width + PITCH.apron * 2 + 6);

  // Stand steps (drawn in screen-space metres: depth squashed, height lifted).
  ctx.setTransform(PX, 0, 0, PX, -MIN_X * PX, -MIN_Y * PX * TILT);
  const step = (x0, x1, y, z, shade) => {
    ctx.fillStyle = shade;
    const top = y * TILT - (z + 0.6) * RISE;
    ctx.fillRect(x0, top, x1 - x0, 0.95 * TILT + 0.6 * RISE + 0.02);
  };
  for (let row = 14; row >= 0; row -= 1) {
    const y = -PITCH.apron - 3.4 - row * 0.95;
    step(MIN_X, MAX_X, y, 0.6 + row * 0.62, row % 2 ? '#1b2233' : '#222a3d');
  }
  for (let row = 0; row < 5; row += 1) {
    const y = PITCH.width + PITCH.apron + 3.2 + row * 0.95;
    step(MIN_X, MAX_X, y, 0.2 + row * 0.3, row % 2 ? '#1b2233' : '#222a3d');
  }

  // Ad boards: an upright band just off the pitch, top and bottom.
  ctx.font = 'bold 0.72px "Trebuchet MS", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const colours = ['#e8452c', '#1e6fd9', '#f3b51b', '#1aa37a', '#8e44d6', '#ef6aa0'];
  for (const [y, h] of [[-PITCH.apron - 0.6, 1.0], [PITCH.width + PITCH.apron + 0.2, 1.0]]) {
    let index = y < 0 ? 0 : 3;
    for (let x = MIN_X + 2; x < MAX_X - 2; x += 12, index += 1) {
      const top = y * TILT - h * RISE;
      ctx.fillStyle = colours[index % colours.length];
      ctx.fillRect(x, top, 11.8, h * RISE);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x, top, 11.8, 0.12);
      ctx.fillStyle = '#fff';
      ctx.fillText(ADS[index % ADS.length], x + 5.9, top + h * RISE / 2 + 0.03);
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  return { canvas, minX: MIN_X, minY: MIN_Y, px: PX };
}

/** Seats for the crowd: each fan has a seat, a shirt colour and a jump phase. */
export function makeCrowd(homeColour, awayColour) {
  const random = makeRandom(42);
  const fans = [];
  const neutrals = ['#d9d9d9', '#3a3f4b', '#c0392b', '#2c3e50', '#f1c40f', '#7f8c8d', '#ecf0f1'];
  const pick = (x) => {
    const r = random();
    if (r < 0.55) return x < PITCH.length / 2 ? homeColour : awayColour;
    return neutrals[Math.floor(random() * neutrals.length)];
  };
  for (let row = 0; row < 15; row += 1) {
    const y = -PITCH.apron - 3.4 - row * 0.95 + 0.4;
    const z = 0.6 + row * 0.62 + 0.6;
    for (let x = MIN_X + 0.5; x < MAX_X; x += 0.85 + random() * 0.2) {
      if (random() < 0.08) continue;
      fans.push({ x, y, z, colour: pick(x), skin: random() < 0.5 ? '#e7b894' : '#8a5a3c', phase: random() * Math.PI * 2, home: x < PITCH.length / 2 });
    }
  }
  for (let row = 0; row < 5; row += 1) {
    const y = PITCH.width + PITCH.apron + 3.2 + row * 0.95 + 0.4;
    const z = 0.2 + row * 0.3 + 0.6;
    for (let x = MIN_X + 0.5; x < MAX_X; x += 0.85 + random() * 0.2) {
      if (random() < 0.1) continue;
      fans.push({ x, y, z, colour: pick(x), skin: random() < 0.5 ? '#e7b894' : '#8a5a3c', phase: random() * Math.PI * 2, home: x < PITCH.length / 2 });
    }
  }
  return fans;
}

export function drawStadium(ctx, camera, baked) {
  const s = camera.scale / baked.px;
  const origin = project(camera, baked.minX, baked.minY, 0);
  ctx.drawImage(baked.canvas, origin.x, origin.y, baked.canvas.width * s, baked.canvas.height * s);
}

/**
 * The crowd, live: they sway with the excitement and leap when a goal goes in (`roarFor` is the
 * scoring side: 0 home, 1 away, -1 none).
 */
export function drawCrowd(ctx, camera, fans, time, excitement, roarFor) {
  const scale = camera.scale;
  const w = 0.5 * scale;
  const h = 0.62 * scale;
  for (const fan of fans) {
    const p = project(camera, fan.x, fan.y, fan.z);
    if (p.x < -20 || p.x > camera.width + 20 || p.y < -30 || p.y > camera.height + 30) continue;
    const cheering = roarFor >= 0 && (fan.home ? roarFor === 0 : roarFor === 1);
    const jump = cheering ? Math.abs(Math.sin(time * 9 + fan.phase)) * 0.55 : Math.max(0, Math.sin(time * 3 + fan.phase)) * 0.08 * (0.3 + excitement * 2);
    const y = p.y - jump * scale;
    ctx.fillStyle = fan.colour;
    ctx.fillRect(p.x - w / 2, y - h, w, h);
    ctx.fillStyle = fan.skin;
    ctx.beginPath();
    ctx.arc(p.x, y - h - 0.16 * scale, 0.17 * scale, 0, Math.PI * 2);
    ctx.fill();
    if (cheering) {
      ctx.strokeStyle = fan.skin;
      ctx.lineWidth = Math.max(1, 0.08 * scale);
      ctx.beginPath();
      ctx.moveTo(p.x - w / 2, y - h * 0.9); ctx.lineTo(p.x - w * 0.8, y - h * 1.7);
      ctx.moveTo(p.x + w / 2, y - h * 0.9); ctx.lineTo(p.x + w * 0.8, y - h * 1.7);
      ctx.stroke();
    }
  }
}

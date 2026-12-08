// Menus drawn on the canvas over a live AI match: the title screen (pick clubs, difficulty and
// match length), pause, and the full-time report with the match statistics.
import { CLUBS } from './teams.js';
import { DIFFICULTY, MATCH } from './config.js';

const FONT = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Buttons are rebuilt every frame; clicks are tested against the last frame's. */
export function createMenu() {
  return { buttons: [], hover: null, settings: { home: 0, away: 1, difficulty: 1, length: MATCH.defaultLength }, focus: 4 };
}

function button(ctx, menu, id, x, y, w, h, label, active, mouse) {
  const hover = mouse && mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
  menu.buttons.push({ id, x, y, w, h });
  ctx.fillStyle = active ? '#ffd23f' : hover ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.1)';
  roundRect(ctx, x, y, w, h, 8); ctx.fill();
  ctx.fillStyle = active ? '#10131f' : '#fff';
  ctx.font = `bold ${Math.round(h * 0.42)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
}

function kitCard(ctx, menu, x, y, clubIndex, side, mouse) {
  const club = CLUBS[clubIndex];
  ctx.fillStyle = 'rgba(10,14,28,0.85)';
  roundRect(ctx, x, y, 250, 190, 14); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = `bold 12px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(side === 'home' ? 'YOU' : 'OPPONENT', x + 125, y + 20);
  // A shirt.
  const cx = x + 125;
  const cy = y + 85;
  ctx.fillStyle = club.shirt;
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy - 38); ctx.lineTo(cx - 58, cy - 22); ctx.lineTo(cx - 46, cy + 2); ctx.lineTo(cx - 34, cy - 6);
  ctx.lineTo(cx - 34, cy + 42); ctx.lineTo(cx + 34, cy + 42); ctx.lineTo(cx + 34, cy - 6); ctx.lineTo(cx + 46, cy + 2);
  ctx.lineTo(cx + 58, cy - 22); ctx.lineTo(cx + 28, cy - 38); ctx.quadraticCurveTo(cx, cy - 24, cx - 28, cy - 38);
  ctx.fill();
  ctx.fillStyle = club.trim;
  ctx.fillRect(cx - 34, cy - 4, 68, 8);
  ctx.font = `bold 26px ${FONT}`;
  ctx.fillText(side === 'home' ? '10' : '9', cx, cy + 24);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText(club.name, x + 125, y + 150);
  button(ctx, menu, `${side}-prev`, x + 10, y + 70, 34, 34, '<', false, mouse);
  button(ctx, menu, `${side}-next`, x + 206, y + 70, 34, 34, '>', false, mouse);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = `12px ${FONT}`;
  ctx.fillText(side === 'home' ? '← → to change' : '↑ ↓ to change', x + 125, y + 175);
}

export function drawTitle(ctx, menu, width, height, mouse, time) {
  menu.buttons = [];
  ctx.fillStyle = 'rgba(5,8,18,0.55)';
  ctx.fillRect(0, 0, width, height);
  const cx = width / 2;
  // Logo.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255,210,63,0.6)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = '#ffd23f';
  ctx.font = `italic 900 ${Math.min(96, width * 0.075)}px ${FONT}`;
  ctx.fillText('FLOODLIGHT FC', cx, height * 0.15);
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText('THE NIGHT CUP  ·  7-A-SIDE SOCCER UNDER THE LIGHTS', cx, height * 0.15 + 52);

  const top = height * 0.29;
  kitCard(ctx, menu, cx - 300, top, menu.settings.home, 'home', mouse);
  kitCard(ctx, menu, cx + 50, top, menu.settings.away, 'away', mouse);
  ctx.fillStyle = '#fff';
  ctx.font = `italic 900 40px ${FONT}`;
  ctx.fillText('VS', cx, top + 95);

  const rowY = top + 215;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('DIFFICULTY', cx - 160, rowY);
  ctx.fillText('MATCH LENGTH', cx + 160, rowY);
  DIFFICULTY.forEach((d, i) => button(ctx, menu, `diff-${i}`, cx - 280 + i * 82, rowY + 12, 76, 34, d.name, menu.settings.difficulty === i, mouse));
  MATCH.lengths.forEach((m, i) => button(ctx, menu, `len-${i}`, cx + 40 + i * 82, rowY + 12, 76, 34, `${m} min`, menu.settings.length === i, mouse));

  const pulse = 1 + Math.sin(time * 4) * 0.03;
  const bw = 260 * pulse;
  button(ctx, menu, 'start', cx - bw / 2, rowY + 70, bw, 58, 'KICK OFF  ⏎', true, mouse);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = `13px ${FONT}`;
  ctx.fillText('Keyboard: WASD/Arrows · Shift sprint · J/Space pass · L lob · K shoot (hold) · Q switch · E tactic · P pause · M mute', cx, rowY + 152);
  ctx.fillText('Mouse: left-click a team-mate to pass to him · hold right button to power a shot at the pointer', cx, rowY + 172);
}

export function drawPause(ctx, menu, width, height, mouse) {
  menu.buttons = [];
  ctx.fillStyle = 'rgba(5,8,18,0.6)';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = `italic 900 64px ${FONT}`;
  ctx.fillText('PAUSED', width / 2, height * 0.35);
  button(ctx, menu, 'resume', width / 2 - 120, height * 0.45, 240, 50, 'RESUME', true, mouse);
  button(ctx, menu, 'quit', width / 2 - 120, height * 0.45 + 64, 240, 50, 'MAIN MENU', false, mouse);
}

function statRow(ctx, x, y, w, label, a, b, homeColour, awayColour, format = (v) => String(v)) {
  const total = a + b || 1;
  ctx.fillStyle = '#fff';
  ctx.font = `bold 16px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(format(a), x, y);
  ctx.textAlign = 'right';
  ctx.fillText(format(b), x + w, y);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `bold 12px ${FONT}`;
  ctx.fillText(label, x + w / 2, y);
  ctx.fillStyle = homeColour;
  ctx.fillRect(x, y + 10, w * (a / total), 6);
  ctx.fillStyle = awayColour;
  ctx.fillRect(x + w * (a / total), y + 10, w * (b / total), 6);
}

export function drawFullTime(ctx, menu, match, width, height, mouse) {
  menu.buttons = [];
  ctx.fillStyle = 'rgba(5,8,18,0.62)';
  ctx.fillRect(0, 0, width, height);
  const [home, away] = match.teams;
  const pw = 620;
  const ph = 440;
  const x = width / 2 - pw / 2;
  const y = height / 2 - ph / 2;
  ctx.fillStyle = 'rgba(12,16,32,0.95)';
  roundRect(ctx, x, y, pw, ph, 16); ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(x, y, pw, 6);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd23f';
  ctx.font = `italic 900 34px ${FONT}`;
  ctx.fillText('FULL TIME', width / 2, y + 40);
  ctx.fillStyle = '#fff';
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(home.club.name, width / 2 - 70, y + 92);
  ctx.textAlign = 'left';
  ctx.fillText(away.club.name, width / 2 + 70, y + 92);
  ctx.textAlign = 'center';
  ctx.font = `900 46px ${FONT}`;
  ctx.fillText(`${home.score} - ${away.score}`, width / 2, y + 92);
  const winner = home.score === away.score ? 'A DRAW UNDER THE LIGHTS' : `${(home.score > away.score ? home : away).club.name.toUpperCase()} WIN`;
  ctx.font = `bold 14px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(winner, width / 2, y + 128);
  // Scorers.
  ctx.font = `13px ${FONT}`;
  const homeGoals = match.scorers.filter((s) => s.team === 0).map((s) => `${s.name} ${s.minute}'`);
  const awayGoals = match.scorers.filter((s) => s.team === 1).map((s) => `${s.name} ${s.minute}'`);
  ctx.textAlign = 'right';
  homeGoals.slice(0, 4).forEach((g, i) => ctx.fillText(`⚽ ${g}`, width / 2 - 70, y + 152 + i * 17));
  ctx.textAlign = 'left';
  awayGoals.slice(0, 4).forEach((g, i) => ctx.fillText(`⚽ ${g}`, width / 2 + 70, y + 152 + i * 17));

  const sx = x + 60;
  const sw = pw - 120;
  const poss = home.stats.possession + away.stats.possession || 1;
  const sy = y + 236;
  statRow(ctx, sx, sy, sw, 'POSSESSION', Math.round((home.stats.possession / poss) * 100), Math.round((away.stats.possession / poss) * 100), home.club.shirt, away.club.shirt, (v) => `${v}%`);
  statRow(ctx, sx, sy + 38, sw, 'SHOTS', home.stats.shots, away.stats.shots, home.club.shirt, away.club.shirt);
  statRow(ctx, sx, sy + 76, sw, 'ON TARGET', home.stats.onTarget, away.stats.onTarget, home.club.shirt, away.club.shirt);
  statRow(ctx, sx, sy + 114, sw, 'PASSES', home.stats.passes, away.stats.passes, home.club.shirt, away.club.shirt);
  button(ctx, menu, 'rematch', width / 2 - 210, y + ph - 64, 200, 46, 'REMATCH', true, mouse);
  button(ctx, menu, 'quit', width / 2 + 10, y + ph - 64, 200, 46, 'MAIN MENU', false, mouse);
}

/** The id of the button under a click, if any. */
export function hitButton(menu, x, y) {
  for (const b of menu.buttons) if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  return null;
}

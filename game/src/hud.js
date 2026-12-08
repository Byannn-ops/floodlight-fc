// The broadcast overlay: scoreboard and clock, the radar minimap, the controlled player's card
// with stamina, the team tactic, and the big banners (GOAL!, HALF TIME, CORNER...).
import { PITCH } from './config.js';
import { TACTICS } from './ai.js';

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

export function clockText(match) {
  const minutes = Math.floor(match.clock);
  const seconds = Math.floor((match.clock - minutes) * 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

/** Scoreboard: two club badges, the score and the running clock with the half. */
export function drawScoreboard(ctx, match, x = 18, y = 16) {
  const [home, away] = match.teams;
  const h = 40;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = 'rgba(10,14,28,0.92)';
  roundRect(ctx, x, y, 318, h, 9);
  ctx.fill();
  ctx.restore();
  const badge = (club, bx) => {
    ctx.fillStyle = club.shirt;
    roundRect(ctx, bx, y + 7, 26, 26, 6); ctx.fill();
    ctx.fillStyle = club.trim;
    ctx.fillRect(bx + 4, y + 17, 18, 5);
  };
  badge(home.club, x + 8);
  badge(away.club, x + 166);
  ctx.font = `bold 19px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText(home.club.short, x + 40, y + h / 2 + 1);
  ctx.fillText(away.club.short, x + 198, y + h / 2 + 1);
  // Score box.
  ctx.fillStyle = '#f5f7ff';
  roundRect(ctx, x + 92, y + 5, 66, 30, 6); ctx.fill();
  ctx.fillStyle = '#0b1020';
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${home.score} - ${away.score}`, x + 125, y + h / 2 + 1);
  // Clock.
  ctx.fillStyle = '#ffd23f';
  roundRect(ctx, x + 242, y + 5, 70, 30, 6); ctx.fill();
  ctx.fillStyle = '#10131f';
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillText(clockText(match), x + 277, y + h / 2 + 1);
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.textAlign = 'left';
  const label = match.phase === 'fulltime' ? 'FULL TIME' : match.half === 1 ? '1ST HALF' : '2ND HALF';
  ctx.fillText(label, x + 6, y + h + 12);
}

/** Radar: the whole pitch small, with every player and the ball. */
export function drawMinimap(ctx, match, x, y, w) {
  const h = w * (PITCH.width / PITCH.length);
  ctx.fillStyle = 'rgba(10,30,18,0.78)';
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, (PITCH.circle / PITCH.length) * w, 0, Math.PI * 2); ctx.stroke();
  const bh = (PITCH.boxHalfWidth * 2 / PITCH.width) * h;
  const bw = (PITCH.boxDepth / PITCH.length) * w;
  ctx.strokeRect(x, y + h / 2 - bh / 2, bw, bh);
  ctx.strokeRect(x + w - bw, y + h / 2 - bh / 2, bw, bh);
  for (const team of match.teams) {
    for (const p of team.players) {
      ctx.fillStyle = p === match.controlled ? '#ffe14d' : team.club.shirt;
      ctx.strokeStyle = '#000';
      ctx.beginPath();
      ctx.arc(x + (p.x / PITCH.length) * w, y + (p.y / PITCH.width) * h, p === match.controlled ? 4 : 3, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x + (match.ball.x / PITCH.length) * w, y + (match.ball.y / PITCH.width) * h, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

/** The controlled player's card: number, name, stamina; and the team's tactic. */
export function drawPlayerCard(ctx, match, x, y) {
  const me = match.controlled;
  if (!me || match.humanTeam < 0) return;
  const team = match.teams[me.team];
  ctx.fillStyle = 'rgba(10,14,28,0.88)';
  roundRect(ctx, x, y, 236, 62, 9); ctx.fill();
  ctx.fillStyle = team.club.shirt;
  roundRect(ctx, x + 8, y + 8, 46, 46, 8); ctx.fill();
  ctx.fillStyle = team.club.trim;
  ctx.font = `bold 24px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(me.number), x + 31, y + 32);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(me.name, x + 64, y + 18);
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText(`STAMINA · ${TACTICS[team.tactic].toUpperCase()} (E)`, x + 64, y + 35);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(x + 64, y + 44, 160, 8);
  ctx.fillStyle = me.stamina < 0.25 ? '#ff5b4a' : me.stamina < 0.55 ? '#ffc93c' : '#5cff8d';
  ctx.fillRect(x + 64, y + 44, 160 * me.stamina, 8);
}

export function drawControlsHint(ctx, width, height) {
  const lines = ['WASD/Arrows move · Shift sprint', 'J/Space pass · L lob · K shoot (hold)', 'Defend: K tackle · L slide · Q switch', 'Mouse: L-click pass · R-hold shoot'];
  ctx.font = `12px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'top';
  lines.forEach((line, i) => {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(line, width - 15, 17 + i * 16);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(line, width - 16, 16 + i * 16);
  });
}

/** A big centred banner with an optional sub-line; `t` 0..1 animates it in. */
export function drawBanner(ctx, width, height, text, sub, colour, t) {
  const ease = 1 - Math.pow(1 - Math.min(1, t), 3);
  const y = height * 0.38;
  const bandH = 110;
  ctx.save();
  ctx.globalAlpha = Math.min(1, t * 3);
  const grad = ctx.createLinearGradient(0, 0, width, 0);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.2, colour);
  grad.addColorStop(0.8, colour);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, y - bandH / 2, width * ease + 1, bandH);
  ctx.fillStyle = '#fff';
  ctx.font = `italic 900 ${Math.round(64 + (1 - ease) * 30)}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 14;
  ctx.fillText(text, width / 2, y - (sub ? 10 : 0));
  if (sub) {
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(sub, width / 2, y + 36);
  }
  ctx.restore();
}

/** A small strip under the scoreboard: "CORNER · HAW", "SAVE!", tactic changes. */
export function drawTicker(ctx, text, alpha) {
  if (!text || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.font = `bold 15px ${FONT}`;
  const w = ctx.measureText(text).width + 28;
  ctx.fillStyle = 'rgba(255,210,63,0.95)';
  roundRect(ctx, 18, 78, w, 28, 6); ctx.fill();
  ctx.fillStyle = '#10131f';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 32, 92);
  ctx.restore();
}

export function drawHud(ctx, view) {
  const { match, camera, banner, ticker } = view;
  const W = camera.width;
  const H = camera.height;
  drawScoreboard(ctx, match);
  drawTicker(ctx, ticker.text, ticker.time);
  const mapW = Math.min(230, W * 0.2);
  drawMinimap(ctx, match, W - mapW - 22, H - mapW * (PITCH.width / PITCH.length) - 22, mapW);
  drawPlayerCard(ctx, match, 18, H - 80);
  if (match.humanTeam >= 0) drawControlsHint(ctx, W, H);
  if (banner.text) drawBanner(ctx, W, H, banner.text, banner.sub, banner.colour, banner.time);
}

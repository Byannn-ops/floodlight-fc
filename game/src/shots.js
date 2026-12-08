// The screenshot scenes behind ?shot=play|goal|title|end: each plays the real match forward with
// the AI on both sides (a seeded random source, so the same seed gives the same frame) and stops
// at the moment the scene names.
import { STEP, PITCH } from './config.js';
import { makeRandom } from './random.js';

function playUntil(ctx, limitSteps, done) {
  for (let i = 0; i < limitSteps; i += 1) {
    ctx.step(STEP);
    if (done()) return true;
  }
  return false;
}

export function stageShot(name, seed, ctx) {
  Math.random = makeRandom(seed * 9973 + name.length);
  const { game, menu } = ctx;
  menu.settings.home = 0;
  menu.settings.away = 1;

  if (name === 'title') {
    ctx.newMatch(-1);
    game.screen = 'title';
    playUntil(ctx, 60 * 14, () => false);
    return {};
  }

  if (name === 'end') {
    menu.settings.length = 0;
    const match = ctx.newMatch(-1);
    match.realSeconds = 75;
    game.screen = 'play';
    playUntil(ctx, 60 * 200, () => match.phase === 'fulltime');
    playUntil(ctx, 60 * 1.5, () => false);
    game.screen = 'fulltime';
    return {};
  }

  // A match in its second half: the human side's controlled man is the one nearest the ball.
  const match = ctx.newMatch(-1);
  match.humanTeam = -1;
  match.realSeconds = 420;
  game.screen = 'play';
  const follow = () => {
    const team = match.teams[0];
    let best = null;
    let bestD = Infinity;
    for (const p of team.players) {
      if (p.slot === 0) continue;
      const d = Math.hypot(p.x - match.ball.x, p.y - match.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    match.controlled = best;
  };

  if (name === 'goal') {
    playUntil(ctx, 60 * 400, () => { follow(); return match.phase === 'goal' && match.goalTeam === 0; });
    playUntil(ctx, 60 * 0.9, () => false);
    match.humanTeam = 0;
    return {};
  }

  // play: the wide broadcast view of the whole ground, an attack building in the final third.
  game.viewMetres = 118;
  playUntil(ctx, 60 * 400, () => { follow(); return match.teams[0].score + match.teams[1].score >= 1 && match.phase === 'play' && match.clock > 30; });
  playUntil(ctx, 60 * 300, () => {
    follow();
    const b = match.ball;
    return match.phase === 'play' && b.owner && b.owner.team === 0 && (b.x - PITCH.length / 2) * match.teams[0].dir > 22 && Math.abs(b.y - PITCH.width / 2) < 16;
  });
  match.humanTeam = 0;
  return {};
}

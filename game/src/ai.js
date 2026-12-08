// Team AI: shape off the ball, pressing and covering without it, and the carrier's choice to
// dribble, pass, play it long or shoot. The keeper has his own brain at the bottom.
import { FORMATION, KEEPER, PITCH, PLAYER } from './config.js';
import { lobTo, passTo, pickReceiver, shootAt, startSlide } from './player.js';
import { clamp, dist } from './random.js';

export const TACTICS = ['Deep Block', 'Balanced', 'High Press'];

const goalX = (team) => (team.dir > 0 ? PITCH.length : 0); // the goal this team attacks
const ownGoalX = (team) => (team.dir > 0 ? 0 : PITCH.length);

/** Where a slot stands in shape, given how far up the pitch the ball is for this team (0..1). */
export function shapePosition(team, slot, ballProgress, ballY, attacking) {
  const f = FORMATION[slot];
  const half = PITCH.length / 2;
  const tactic = team.tactic ?? 1;
  let depth = f.x * half; // from own goal
  if (slot !== 0) {
    const push = attacking ? 0.62 : 0.4 + tactic * 0.08;
    depth += ballProgress * half * push + (attacking ? 6 : tactic * 2.5 - 3);
    depth = clamp(depth, 8, PITCH.length - 6);
  }
  const x = ownGoalX(team) + team.dir * depth;
  const squeeze = attacking ? 0.85 : 0.68;
  let y = PITCH.width / 2 + (f.y - 0.5) * PITCH.width * squeeze;
  y += (ballY - PITCH.width / 2) * (attacking ? 0.18 : 0.32);
  return { x, y: clamp(y, 3, PITCH.width - 3) };
}

function steer(player, tx, ty, sprint, arriveRadius = 1.5) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.35) { player.wantX = 0; player.wantY = 0; player.wantSprint = false; return; }
  const scale = d < arriveRadius ? d / arriveRadius : 1;
  player.wantX = (dx / d) * scale;
  player.wantY = (dy / d) * scale;
  player.wantSprint = sprint && d > 4 && player.stamina > 0.2;
}

/** Seconds for a player to reach a point (straight line, sprinting). */
const timeTo = (player, x, y) => dist(player.x, player.y, x, y) / (PLAYER.sprint * player.pace);

/** Where the loose ball can be met soonest by this player. */
function interceptPoint(player, ball) {
  let best = { x: ball.x, y: ball.y, t: Infinity };
  let bx = ball.x;
  let by = ball.y;
  let vx = ball.vx;
  let vy = ball.vy;
  for (let t = 0; t <= 2.4; t += 0.1) {
    const reach = timeTo(player, bx, by);
    if (reach <= t + 0.05) return { x: bx, y: by, t };
    if (reach < best.t) best = { x: bx, y: by, t: reach };
    bx += vx * 0.1; by += vy * 0.1;
    vx *= 0.89; vy *= 0.89;
  }
  return best;
}

/** Run every non-human player of a team for one decision step. */
export function thinkTeam(match, team, dt) {
  const ball = match.ball;
  const other = match.teams[1 - team.index];
  const owner = ball.owner;
  const attacking = owner ? owner.team === team.index : match.lastTouchTeam === team.index && ball.vx * team.dir > 2;
  const progress = clamp(((ball.x - ownGoalX(team)) * team.dir) / PITCH.length, 0, 1);
  const level = match.level;

  // Who chases: with the ball loose, each team's fastest to it; defending, the nearest presses.
  const outfield = team.players.filter((p) => p.slot !== 0);
  let chasers = [];
  if (!owner || owner.team !== team.index) {
    const ranked = outfield
      .map((p) => ({ p, t: owner ? timeTo(p, owner.x, owner.y) : interceptPoint(p, ball).t }))
      .sort((a, b) => a.t - b.t);
    const count = owner ? (team.tactic === 2 ? 2 : team.tactic === 0 && progress > 0.55 ? 0 : 1) : 1;
    chasers = ranked.slice(0, Math.max(count, owner && progress < 0.35 ? 1 : count)).map((r) => r.p);
  }

  for (const player of team.players) {
    if (player.human) continue;
    if (player.slot === 0) { thinkKeeper(match, team, player, dt); continue; }
    if (owner === player) { thinkCarrier(match, team, other, player, dt); continue; }
    player.think = (player.think ?? 0) - dt;

    if (chasers.includes(player)) {
      if (owner) {
        // Press: get goal-side of the carrier, then tackle.
        const gx = ownGoalX(team);
        const ax = owner.x + (gx - owner.x) * 0.08;
        const ay = owner.y + (PITCH.width / 2 - owner.y) * 0.05;
        steer(player, ax, ay, true, 0.5);
        const d = dist(player.x, player.y, owner.x, owner.y);
        if (player.think <= 0) {
          player.think = level.reaction * (0.6 + Math.random());
          if (d < PLAYER.tackleReach && player.tackleCooldown <= 0) match.tryTackle(player, owner);
          else if (d < PLAYER.slideReach && d > 1.7 && Math.random() < 0.12 && !owner.holding) {
            startSlide(player, owner.x + owner.vx * 0.25 - player.x, owner.y + owner.vy * 0.25 - player.y);
          }
        }
      } else {
        const meet = interceptPoint(player, ball);
        steer(player, meet.x, meet.y, true, 0.3);
      }
      continue;
    }

    let target = shapePosition(team, player.slot, progress, ball.y, attacking);
    if (attacking && player.role === 'FW') {
      // Forward: hang on the last defender's shoulder, drifting to the open side.
      const deepest = other.players.filter((f) => f.slot !== 0).reduce((m, f) => (f.x * team.dir > m * team.dir ? f.x : m), ownGoalX(team));
      target.x = clamp(deepest - team.dir * 0.8, 6, PITCH.length - 6);
      target.y = clamp(ball.y + Math.sin(match.time * 0.6 + player.slot) * 9, 6, PITCH.width - 6);
    } else if (!attacking && (player.role === 'DF' || player.role === 'MF')) {
      // Mark the nearest attacker in my zone, goal-side.
      let mark = null;
      let best = 12;
      for (const foe of other.players) {
        if (foe.slot === 0 || foe === owner) continue;
        const d = dist(foe.x, foe.y, target.x, target.y);
        if (d < best) { best = d; mark = foe; }
      }
      if (mark) {
        const gx = ownGoalX(team);
        target = { x: mark.x + (gx - mark.x) * 0.12, y: mark.y + (PITCH.width / 2 - mark.y) * 0.08 };
      }
    }
    steer(player, target.x, target.y, dist(player.x, player.y, target.x, target.y) > 9, 2.2);
  }
}

/** The carrier: shoot when in range, pass when a teammate is better placed, else dribble. */
function thinkCarrier(match, team, other, player, dt) {
  const ball = match.ball;
  const level = match.level;
  const gx = goalX(team);
  const gy = PITCH.width / 2;
  const toGoal = dist(player.x, player.y, gx, gy);
  let pressure = Infinity;
  let presser = null;
  for (const foe of other.players) {
    const d = dist(foe.x, foe.y, player.x, player.y);
    if (d < pressure) { pressure = d; presser = foe; }
  }

  // Dribble direction: at goal, bending away from the nearest opponent ahead.
  let dx = gx - player.x;
  let dy = (gy - player.y) * 0.6;
  const length = Math.hypot(dx, dy) || 1;
  dx /= length; dy /= length;
  if (presser && pressure < 6) {
    const ax = presser.x - player.x;
    const ay = presser.y - player.y;
    const side = ax * dy - ay * dx > 0 ? -1 : 1;
    dx += -dy * side * 0.9 * (6 - pressure) / 6;
    dy += dx * side * 0.9 * (6 - pressure) / 6;
    const l2 = Math.hypot(dx, dy) || 1;
    dx /= l2; dy /= l2;
  }
  if (player.y < 3 && dy < 0) dy = 0.3;
  if (player.y > PITCH.width - 3 && dy > 0) dy = -0.3;
  player.wantX = dx;
  player.wantY = dy;
  player.wantSprint = pressure > 3 && player.stamina > 0.35;

  player.think = (player.think ?? 0.3) - dt;
  if (player.think > 0 || match.restartGrace > 0.2) return;
  player.think = level.reaction * (0.5 + Math.random() * 0.8);

  const angleOpen = Math.abs(player.y - gy) < 16 + Math.max(0, 22 - toGoal);
  if (toGoal < 25 && angleOpen && (toGoal < 15 || pressure > 3 || Math.random() < 0.35)) {
    const keeper = other.players[0];
    const farPost = keeper.y > gy ? -1 : 1;
    const aimY = gy + farPost * (PITCH.goalHalfWidth - 0.7) + (Math.random() - 0.5) * 2 * level.shotError * toGoal;
    const power = clamp(0.45 + toGoal / 40, 0.5, 1);
    shootAt(ball, player, gx, aimY, power, (Math.random() - 0.5) * 6);
    match.noteShot(player, gx, aimY);
    return;
  }

  // Pass options.
  let best = null;
  let bestScore = pressure < 2.6 ? 0.6 : 1.6 + (toGoal < 35 ? 0.3 : 0);
  let bestLob = false;
  for (const mate of team.players) {
    if (mate === player || mate.slot === 0 && pressure > 4) continue;
    const d = dist(mate.x, mate.y, player.x, player.y);
    if (d < 5 || d > 42) continue;
    const gain = (mate.x - player.x) * team.dir;
    let open = Infinity;
    let blocked = 0;
    for (const foe of other.players) {
      open = Math.min(open, dist(foe.x, foe.y, mate.x, mate.y));
      const t = clamp(((foe.x - player.x) * (mate.x - player.x) + (foe.y - player.y) * (mate.y - player.y)) / (d * d), 0, 1);
      if (dist(foe.x, foe.y, player.x + (mate.x - player.x) * t, player.y + (mate.y - player.y) * t) < 1.8) blocked += 1;
    }
    const lob = blocked > 0 && d > 16 && gain > 6;
    let score = gain * 0.09 + Math.min(open, 8) * 0.22 - (lob ? 0.7 : blocked * 2.2) - d * 0.02 + Math.random() * 0.5;
    if (mate.role === 'FW' && gain > 0) score += 0.4;
    if (score > bestScore) { bestScore = score; best = mate; bestLob = lob; }
  }
  if (best) {
    if (bestLob) lobTo(ball, player, best.x + best.vx * 0.9 + team.dir * 2, best.y + best.vy * 0.9);
    else passTo(ball, player, best);
    match.notePass(player, best);
  }
}

/** The keeper: hold the angle, come for loose balls in the box, save shots, then distribute. */
function thinkKeeper(match, team, keeper, dt) {
  const ball = match.ball;
  const gx = ownGoalX(team);
  const gy = PITCH.width / 2;
  const level = match.level;

  if (ball.owner === keeper) {
    keeper.wantX = 0; keeper.wantY = 0;
    keeper.holding -= dt;
    if (keeper.holding <= 0 && match.restartGrace <= 0) {
      const mates = team.players.filter((p) => p !== keeper);
      const other = match.teams[1 - team.index];
      let best = null;
      let bestOpen = 0;
      for (const mate of mates) {
        let open = Infinity;
        for (const foe of other.players) open = Math.min(open, dist(foe.x, foe.y, mate.x, mate.y));
        const d = dist(mate.x, mate.y, keeper.x, keeper.y);
        if (open > bestOpen && d < 38) { bestOpen = open; best = mate; }
      }
      if (best && bestOpen > 4) passTo(ball, keeper, best);
      else lobTo(ball, keeper, PITCH.length / 2 + (Math.random() - 0.5) * 10, gy + (Math.random() - 0.5) * 30);
      if (best) match.notePass(keeper, best);
      keeper.holding = 0;
    }
    return;
  }

  // Shot coming? Dive across to where it crosses my line.
  const incoming = !ball.owner && (ball.vx * (gx - ball.x) > 0) && Math.abs(ball.vx) > 6;
  if (incoming) {
    const t = (keeper.x - ball.x) / ball.vx;
    if (t > 0 && t < 1.4) {
      const crossY = ball.y + ball.vy * t;
      if (Math.abs(crossY - gy) < PITCH.goalHalfWidth + 2.5) {
        steer(keeper, keeper.x, clamp(crossY, gy - PITCH.goalHalfWidth, gy + PITCH.goalHalfWidth), true, 0.4);
        keeper.wantSprint = true;
        return;
      }
    }
  }

  // Come for a loose ball in the box when I get there first.
  const inBox = Math.abs(ball.x - gx) < PITCH.boxDepth && Math.abs(ball.y - gy) < PITCH.boxHalfWidth;
  if (!ball.owner && inBox && ball.z < 1.5) {
    const mine = timeTo(keeper, ball.x, ball.y);
    const theirs = Math.min(...match.teams[1 - team.index].players.map((p) => timeTo(p, ball.x, ball.y)));
    if (mine < theirs + 0.15) { steer(keeper, ball.x, ball.y, true, 0.2); return; }
  }
  if (ball.owner && ball.owner.team !== team.index && inBox && dist(ball.x, ball.y, gx, gy) < 11) {
    steer(keeper, ball.x, ball.y, true, 0.3); // smother
    if (dist(keeper.x, keeper.y, ball.x, ball.y) < PLAYER.tackleReach && keeper.tackleCooldown <= 0) match.tryTackle(keeper, ball.owner);
    return;
  }

  // Angle play: on the line from ball to goal centre, a few metres out.
  const toBall = dist(ball.x, ball.y, gx, gy);
  const out = clamp(1 + toBall * 0.08, 1, 4.2);
  const ky = gy + (ball.y - gy) * clamp(out / Math.max(toBall, 1), 0, 1) * 1.4;
  steer(keeper, gx + team.dir * out, clamp(ky, gy - PITCH.goalHalfWidth + 0.4, gy + PITCH.goalHalfWidth - 0.4), false, 1);
  void KEEPER;
}

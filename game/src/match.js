// The referee: the clock and halves, kick-offs, goals, throw-ins, corners and goal kicks, who has
// the ball, tackles and keeper saves, and the match statistics.
import { DIFFICULTY, KEEPER, MATCH, PITCH, PLAYER, BALL, STEP } from './config.js';
import { createBall, placeBall, stepBall, kickBall, ballSpeed } from './ball.js';
import { createPlayer, stepPlayer } from './player.js';
import { CLUBS, makeSquad } from './teams.js';
import { thinkTeam, shapePosition } from './ai.js';
import { clamp, dist } from './random.js';

const FULL_TIME = 90;

export function createMatch({ home, away, humanTeam = 0, difficulty = 1, lengthIndex = MATCH.defaultLength }) {
  const teams = [home, away].map((clubIndex, index) => {
    const squad = makeSquad(clubIndex);
    const team = {
      index,
      clubIndex,
      club: CLUBS[clubIndex],
      dir: index === 0 ? 1 : -1,
      score: 0,
      tactic: 1,
      stats: { shots: 0, onTarget: 0, passes: 0, possession: 0, tackles: 0 },
      players: [],
    };
    team.players = squad.map((profile, slot) => createPlayer(index, slot, profile));
    return team;
  });

  const match = {
    teams,
    ball: createBall(),
    humanTeam,
    level: DIFFICULTY[difficulty],
    difficulty,
    realSeconds: MATCH.lengths[lengthIndex] * 60,
    clock: 0, // match minutes
    half: 1,
    phase: 'kickoff',
    phaseTime: 0,
    restart: null,
    restartGrace: 0,
    time: 0,
    lastTouchTeam: 0,
    controlled: null,
    events: [],
    scorers: [],
    lastShot: null,
    excitement: 0,
    slowmo: 0,
    tryTackle: null,
    noteShot: null,
    notePass: null,
  };

  match.tryTackle = (tackler, victim) => resolveTackle(match, tackler, victim);
  match.noteShot = (shooter, tx, ty) => {
    const team = match.teams[shooter.team];
    team.stats.shots += 1;
    const onTarget = Math.abs(ty - PITCH.width / 2) < PITCH.goalHalfWidth;
    if (onTarget) team.stats.onTarget += 1;
    match.lastShot = { team: shooter.team, time: match.time, shooter };
    match.events.push({ type: 'shot', player: shooter });
  };
  match.notePass = (passer, receiver) => {
    match.teams[passer.team].stats.passes += 1;
    match.events.push({ type: 'pass', passer, receiver });
  };

  setKickoff(match, 0);
  return match;
}

export const matchMinute = (match) => Math.min(FULL_TIME, Math.floor(match.clock));

function formationSpot(match, team, slot, kickoff) {
  const spot = shapePosition(team, slot, 0.25, PITCH.width / 2, false);
  if (kickoff) {
    // Everyone in their own half for a kick-off.
    const half = PITCH.length / 2;
    if ((spot.x - half) * team.dir > -1.5) spot.x = half - team.dir * 1.5;
  }
  return spot;
}

function setKickoff(match, teamIndex) {
  const ball = match.ball;
  placeBall(ball, PITCH.length / 2, PITCH.width / 2);
  for (const team of match.teams) {
    for (const player of team.players) {
      const spot = formationSpot(match, team, player.slot, true);
      player.x = spot.x; player.y = spot.y;
      player.vx = 0; player.vy = 0; player.slide = 0; player.stunned = 0; player.holding = 0;
      player.faceX = team.dir; player.faceY = 0;
    }
  }
  const taker = match.teams[teamIndex].players[6];
  taker.x = PITCH.length / 2 - match.teams[teamIndex].dir * 0.8;
  taker.y = PITCH.width / 2;
  const mate = match.teams[teamIndex].players[4];
  mate.x = PITCH.length / 2 - match.teams[teamIndex].dir * 3;
  mate.y = PITCH.width / 2 + 6;
  match.restart = { type: 'kickoff', team: teamIndex, taker, x: ball.x, y: ball.y };
  match.phase = 'restart';
  match.phaseTime = MATCH.kickoffDelay;
}

function setRestart(match, type, teamIndex, x, y) {
  const team = match.teams[teamIndex];
  let taker;
  if (type === 'goalkick') taker = team.players[0];
  else {
    let best = Infinity;
    for (const player of team.players) {
      if (player.slot === 0) continue;
      const d = dist(player.x, player.y, x, y);
      if (d < best) { best = d; taker = player; }
    }
  }
  placeBall(match.ball, x, y);
  match.restart = { type, team: teamIndex, taker, x, y };
  match.phase = 'restart';
  match.phaseTime = MATCH.restartDelay;
  match.events.push({ type: 'whistle', blasts: 1 });
  match.events.push({ type: 'restart', kind: type, team: teamIndex });
}

/** Steal or win the ball: the chance depends on the angle and who is tackling. */
function resolveTackle(match, tackler, victim) {
  if (tackler.tackleCooldown > 0 || victim.holding > 0 || match.ball.owner !== victim) return false;
  tackler.tackleCooldown = 0.9;
  const fromFront = (tackler.x - victim.x) * victim.faceX + (tackler.y - victim.y) * victim.faceY > 0;
  let chance = tackler.human ? 0.62 : match.level.tackleWin;
  if (victim.human && !tackler.human) chance = match.level.tackleWin;
  if (!fromFront) chance *= 0.7;
  if (victim.stamina < PLAYER.tiredBelow) chance += 0.15;
  match.events.push({ type: 'tackle', tackler });
  if (Math.random() < chance) {
    match.ball.owner = tackler;
    match.ball.lastTouch = tackler;
    match.lastTouchTeam = tackler.team;
    victim.stunned = 0.55;
    match.teams[tackler.team].stats.tackles += 1;
    match.events.push({ type: 'won', player: tackler });
    return true;
  }
  tackler.stunned = 0.45;
  return false;
}

/** Who touches a loose ball this step: the nearest player within reach, keepers catching shots. */
function settleLooseBall(match) {
  const ball = match.ball;
  if (ball.owner) return;
  let best = null;
  let bestD = Infinity;
  for (const team of match.teams) {
    for (const player of team.players) {
      if (player.stunned > 0) continue;
      if (ball.kickCooldown > 0 && ball.kickedBy === player) continue;
      const d = dist(player.x, player.y, ball.x, ball.y);
      const isKeeper = player.slot === 0;
      const gx = team.dir > 0 ? 0 : PITCH.length;
      const inOwnBox = Math.abs(ball.x - gx) < PITCH.boxDepth && Math.abs(ball.y - PITCH.width / 2) < PITCH.boxHalfWidth;
      const reach = isKeeper && inOwnBox ? KEEPER.reach : player.slide > 0 ? 1.25 : PLAYER.controlReach;
      const height = isKeeper && inOwnBox ? PITCH.goalHeight + 0.4 : 1.1;
      if (d < reach && ball.z < height && d < bestD) { bestD = d; best = player; }
    }
  }
  if (!best) return;

  const speed = ballSpeed(ball);
  const team = match.teams[best.team];
  if (best.slot === 0 && speed > 9 && ball.lastTouch && ball.lastTouch.team !== best.team) {
    // A shot at the keeper: save it, parry it, or let it beat him.
    if (ball.keeperRolled === ball.serial) return;
    ball.keeperRolled = ball.serial;
    const skill = best.human ? 0.72 : match.level.keeper;
    const save = skill - (speed - 18) * 0.025 - (bestD > 1.2 ? 0.15 : 0);
    if (Math.random() < save) {
      if (speed < 24 && ball.z < 2) {
        ball.owner = best; best.holding = KEEPER.holdTime;
        match.events.push({ type: 'save', player: best, caught: true });
      } else {
        const side = ball.y > best.y ? 1 : -1;
        kickBall(ball, best, -ball.vx * 0.25, side * 9, 9, 3, 0);
        match.events.push({ type: 'save', player: best, caught: false });
      }
      ball.lastTouch = best;
      match.lastTouchTeam = best.team;
      best.stunned = 0.4;
    } else {
      best.stunned = 0.6;
    }
    return;
  }

  if (best.slide > 0) {
    // A sliding tackle that reaches the ball pokes it on.
    kickBall(ball, best, best.slideX, best.slideY, 7, 0.5, 0);
    ball.kickCooldown = 0.15;
    match.lastTouchTeam = best.team;
    match.events.push({ type: 'tackle', tackler: best });
    return;
  }

  // First touch: a hard ball can bounce off a player.
  if (speed > 22 && Math.random() < 0.45) {
    ball.vx *= -0.3; ball.vy *= -0.3;
    ball.lastTouch = best;
    match.lastTouchTeam = best.team;
    ball.kickedBy = best; ball.kickCooldown = 0.25;
    return;
  }
  ball.owner = best;
  ball.lastTouch = best;
  if (best.slot === 0 && match.lastTouchTeam !== best.team) best.holding = KEEPER.holdTime;
  match.lastTouchTeam = best.team;
  match.events.push({ type: 'control', player: best, team });
}

/** Goals and the ball leaving the pitch. */
function checkLines(match) {
  const ball = match.ball;
  if (ball.owner) {
    // A carrier can run it out too.
    if (ball.x > 0 && ball.x < PITCH.length && ball.y > 0 && ball.y < PITCH.width) return;
  }
  const cy = PITCH.width / 2;
  for (const lineX of [0, PITCH.length]) {
    const over = lineX === 0 ? ball.x < -BALL.radius : ball.x > PITCH.length + BALL.radius;
    if (!over) continue;
    const scoring = match.teams.find((t) => (t.dir > 0 ? PITCH.length : 0) === lineX);
    const defending = match.teams[1 - scoring.index];
    if (Math.abs(ball.y - cy) < PITCH.goalHalfWidth && ball.z < PITCH.goalHeight) {
      scoreGoal(match, scoring);
      return;
    }
    ball.owner = null;
    if (match.lastShot && match.time - match.lastShot.time < 2.5 && Math.abs(ball.y - cy) < PITCH.goalHalfWidth + 5) match.events.push({ type: 'nearmiss' });
    if (match.lastTouchTeam === defending.index) {
      const cornerY = ball.y < cy ? 0.6 : PITCH.width - 0.6;
      setRestart(match, 'corner', scoring.index, lineX === 0 ? 0.6 : PITCH.length - 0.6, cornerY);
    } else {
      const gx = lineX === 0 ? PITCH.sixDepth : PITCH.length - PITCH.sixDepth;
      setRestart(match, 'goalkick', defending.index, gx, cy + (ball.y < cy ? -4 : 4));
    }
    return;
  }
  if (ball.y < -BALL.radius || ball.y > PITCH.width + BALL.radius) {
    ball.owner = null;
    const x = clamp(ball.x, 1, PITCH.length - 1);
    const y = ball.y < 0 ? 0 : PITCH.width;
    setRestart(match, 'throw', 1 - match.lastTouchTeam, x, y);
  }
}

function scoreGoal(match, scoring) {
  scoring.score += 1;
  const scorer = match.ball.lastTouch && match.ball.lastTouch.team === scoring.index ? match.ball.lastTouch : null;
  const name = scorer ? scorer.short : 'Own goal';
  match.scorers.push({ team: scoring.index, name, minute: Math.max(1, Math.ceil(match.clock)) });
  match.phase = 'goal';
  match.phaseTime = MATCH.celebrateTime;
  match.goalTeam = scoring.index;
  match.goalScorer = scorer;
  match.slowmo = 1.2;
  match.ball.owner = null;
  match.events.push({ type: 'goal', team: scoring.index, scorer, name });
}

function separatePlayers(match) {
  const all = match.allPlayers;
  for (let i = 0; i < all.length; i += 1) {
    for (let j = i + 1; j < all.length; j += 1) {
      const a = all[i];
      const b = all[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2;
      if (d < min && d > 0.0001) {
        const push = (min - d) / 2;
        a.x -= (dx / d) * push; a.y -= (dy / d) * push;
        b.x += (dx / d) * push; b.y += (dy / d) * push;
      }
    }
  }
}

/** Advance the match one fixed step. `control` steers the human's player, if there is one. */
export function stepMatch(match, dt, control) {
  match.allPlayers = match.allPlayers || match.teams.flatMap((t) => t.players);
  match.time += dt;
  if (match.slowmo > 0) match.slowmo -= dt;
  match.restartGrace = Math.max(0, match.restartGrace - dt);

  if (match.phase === 'fulltime') {
    for (const p of match.allPlayers) { p.wantX = 0; p.wantY = 0; stepPlayer(p, dt, 1); }
    return;
  }

  if (match.phase === 'goal' || match.phase === 'halftime') {
    match.phaseTime -= dt;
    // Celebrate: scorers run to the corner flag, the rest drift.
    for (const p of match.allPlayers) {
      if (match.phase === 'goal' && p.team === match.goalTeam && p.slot !== 0) {
        const team = match.teams[p.team];
        const fx = team.dir > 0 ? PITCH.length - 4 : 4;
        const tx = fx + Math.sin(match.time * 2 + p.slot) * 2.5;
        const ty = (match.goalScorer ? match.goalScorer.y : PITCH.width / 2) < PITCH.width / 2 ? 6 : PITCH.width - 6;
        const dx = tx - p.x; const dy = ty - p.y; const d = Math.hypot(dx, dy) || 1;
        p.wantX = d > 1 ? dx / d : 0; p.wantY = d > 1 ? dy / d : 0; p.wantSprint = true;
      } else { p.wantX *= 0.9; p.wantY *= 0.9; p.wantSprint = false; }
      stepPlayer(p, dt, 1);
    }
    stepBall(match.ball, dt);
    if (match.phaseTime <= 0) {
      if (match.phase === 'halftime') {
        match.half = 2;
        for (const team of match.teams) team.dir = -team.dir;
        setKickoff(match, 1);
      } else {
        setKickoff(match, 1 - match.goalTeam);
      }
      match.events.push({ type: 'whistle', blasts: 1 });
    }
    return;
  }

  // The clock runs during play and restarts.
  const before = match.clock;
  match.clock += (dt / match.realSeconds) * FULL_TIME;
  if (match.half === 1 && before < 45 && match.clock >= 45) {
    match.clock = 45;
    match.phase = 'halftime';
    match.phaseTime = 3.4;
    match.ball.owner = null;
    match.events.push({ type: 'whistle', blasts: 2, long: true }, { type: 'halftime' });
    return;
  }
  if (match.clock >= FULL_TIME) {
    match.clock = FULL_TIME;
    match.phase = 'fulltime';
    match.ball.owner = null;
    match.events.push({ type: 'whistle', blasts: 3, long: true }, { type: 'fulltime' });
    return;
  }

  if (match.phase === 'restart') {
    match.phaseTime -= dt;
    const r = match.restart;
    // The taker walks to the ball; everyone else takes their shape.
    for (const team of match.teams) {
      for (const p of team.players) {
        if (p === r.taker) {
          const back = r.type === 'throw' ? 0 : 0.7;
          const tx = r.x - (r.type === 'kickoff' ? team.dir * back : 0) - (r.type === 'corner' ? Math.sign(r.x - PITCH.length / 2) * back : 0);
          const ty = r.y + (r.type === 'throw' ? (r.y > 1 ? 0.6 : -0.6) : 0);
          p.x += (tx - p.x) * 0.2; p.y += (ty - p.y) * 0.2; p.vx = 0; p.vy = 0;
          const fx = PITCH.length / 2 - p.x; const fy = PITCH.width / 2 - p.y; const f = Math.hypot(fx, fy) || 1;
          p.faceX = fx / f; p.faceY = fy / f;
          continue;
        }
        if (r.type === 'kickoff') { p.wantX = 0; p.wantY = 0; stepPlayer(p, dt, 1); continue; }
        const spot = shapePosition(team, p.slot, clamp(((r.x - (team.dir > 0 ? 0 : PITCH.length)) * team.dir) / PITCH.length, 0, 1), r.y, r.team === team.index);
        if (r.type === 'corner' && r.team === team.index && p.slot >= 4) {
          spot.x = (r.x < PITCH.length / 2 ? 7 : PITCH.length - 7) + (p.slot - 5) * 1.5;
          spot.y = PITCH.width / 2 + (p.slot - 5) * 4;
        }
        const dx = spot.x - p.x; const dy = spot.y - p.y; const d = Math.hypot(dx, dy) || 1;
        p.wantX = d > 0.6 ? dx / d : 0; p.wantY = d > 0.6 ? dy / d : 0; p.wantSprint = d > 8;
        stepPlayer(p, dt, 1);
      }
    }
    if (match.phaseTime <= 0) {
      match.phase = 'play';
      match.ball.owner = r.taker;
      match.ball.lastTouch = r.taker;
      match.lastTouchTeam = r.team;
      if (r.taker.slot === 0) r.taker.holding = 0.5;
      match.restartGrace = 0.5;
      r.taker.think = 0.3;
      if (r.type === 'kickoff') match.events.push({ type: 'whistle', blasts: 1 });
      match.events.push({ type: 'control', player: r.taker, team: match.teams[r.team] });
    }
    return;
  }

  // Open play.
  if (control) control(match, dt);
  for (const team of match.teams) thinkTeam(match, team, dt);
  const scale = (p) => (p.team === match.humanTeam ? 1 : match.level.aiSpeed);
  for (const p of match.allPlayers) stepPlayer(p, dt, scale(p));
  separatePlayers(match);
  for (const name of stepBall(match.ball, dt)) match.events.push({ type: name });
  settleLooseBall(match);
  checkLines(match);

  const holder = match.ball.owner ? match.ball.owner.team : match.lastTouchTeam;
  match.teams[holder].stats.possession += dt;

  // Crowd excitement: the ball near a goal, or flying at one.
  const nearGoal = Math.min(match.ball.x, PITCH.length - match.ball.x);
  const target = clamp(1 - nearGoal / 30, 0, 1) * (Math.abs(match.ball.y - PITCH.width / 2) < 20 ? 1 : 0.5);
  match.excitement += (target - match.excitement) * Math.min(1, dt * 1.5);
}

export { STEP };

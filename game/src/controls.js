// The human player's controls: run, sprint, pass, lob, charge and shoot, tackle, slide and switch,
// by keyboard or mouse. Mouse: left click passes to (or switches to) the man nearest the pointer,
// hold the right button to charge a shot at the pointer.
import { BALL, PITCH, PLAYER } from './config.js';
import { kickBall } from './ball.js';
import { lobTo, passTo, pickReceiver, shootAt, startSlide } from './player.js';
import { clamp, dist } from './random.js';
import { TACTICS } from './ai.js';

export function createControls(input, screenToWorld) {
  const state = { charge: 0, charging: false, chargeByMouse: false, switchCooldown: 0 };

  function setControlled(match, player) {
    if (match.controlled) match.controlled.human = false;
    match.controlled = player;
    if (player) player.human = true;
  }

  function nearestTo(team, x, y, exclude) {
    let best = null;
    let bestD = Infinity;
    for (const p of team.players) {
      if (p === exclude || p.slot === 0) continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function control(match, dt) {
    const team = match.teams[match.humanTeam];
    const other = match.teams[1 - match.humanTeam];
    const ball = match.ball;
    state.switchCooldown = Math.max(0, state.switchCooldown - dt);

    // Who am I? The carrier when we have it; otherwise the man nearest the ball, with hysteresis.
    if (ball.owner && ball.owner.team === team.index) {
      if (ball.owner.slot !== 0 && match.controlled !== ball.owner) setControlled(match, ball.owner);
      if (ball.owner.slot === 0 && match.controlled === ball.owner) setControlled(match, nearestTo(team, ball.x, ball.y));
    } else if (!match.controlled || match.controlled.slot === 0) {
      setControlled(match, nearestTo(team, ball.x, ball.y));
    } else if (state.switchCooldown <= 0) {
      const near = nearestTo(team, ball.x, ball.y);
      const mine = dist(match.controlled.x, match.controlled.y, ball.x, ball.y);
      if (near && near !== match.controlled && dist(near.x, near.y, ball.x, ball.y) < mine - 8) {
        setControlled(match, near);
        state.switchCooldown = 0.8;
      }
    }
    const me = match.controlled;
    if (!me) return;

    const dir = input.direction();
    me.wantX = dir.x;
    me.wantY = dir.y;
    me.wantSprint = input.isDown('sprint');
    const mouse = input.mouse;
    const pointer = screenToWorld(mouse.x, mouse.y);

    if (input.wasPressed('tactic')) {
      team.tactic = (team.tactic + 1) % TACTICS.length;
      match.events.push({ type: 'tactic', name: TACTICS[team.tactic] });
    }

    const aimX = dir.x || dir.y ? dir.x : me.faceX;
    const aimY = dir.x || dir.y ? dir.y : me.faceY;

    if (ball.owner === me) {
      // Pass: keyboard to the best man in the held direction; mouse to the man nearest the pointer.
      if (input.wasPressed('pass') || mouse.leftPressed) {
        let receiver;
        if (mouse.leftPressed) {
          receiver = nearestTo(team, pointer.x, pointer.y, me);
          if (receiver && dist(receiver.x, receiver.y, pointer.x, pointer.y) > 7) receiver = null;
        } else {
          receiver = pickReceiver(me, team.players, other.players, aimX, aimY) ?? pickReceiver(me, team.players, other.players, aimX, aimY, -0.4);
        }
        if (receiver) {
          passTo(ball, me, receiver);
          match.notePass(me, receiver);
          setControlled(match, receiver);
        } else if (mouse.leftPressed) {
          const d = dist(me.x, me.y, pointer.x, pointer.y);
          kickBall(ball, me, pointer.x - me.x, pointer.y - me.y, clamp(10 + d * 0.45, 11, BALL.passSpeedMax), 0.6);
        } else {
          kickBall(ball, me, aimX, aimY, 15, 0.6);
        }
        return;
      }
      // Lob: over the top to the most advanced runner in that direction, into his path.
      if (input.wasPressed('lob')) {
        const runner = pickReceiver(me, team.players, other.players, aimX, aimY) ?? nearestTo(team, me.x + team.dir * 25, me.y, me);
        if (runner) {
          lobTo(ball, me, runner.x + runner.vx * 1.1 + team.dir * 3, runner.y + runner.vy * 1.1);
          match.notePass(me, runner);
          setControlled(match, runner);
        }
        return;
      }
      // Shoot: hold to charge, release to strike. The held up/down picks the corner.
      if (input.wasPressed('shoot') || mouse.rightPressed) {
        state.charging = true;
        state.charge = 0;
        state.chargeByMouse = mouse.rightPressed;
      }
    } else if (ball.owner && ball.owner.team !== team.index) {
      if (input.wasPressed('shoot') && dist(me.x, me.y, ball.owner.x, ball.owner.y) < PLAYER.tackleReach + 0.4) {
        match.tryTackle(me, ball.owner);
      }
    }
    if (ball.owner !== me && !state.charging) {
      if (input.wasPressed('lob') || mouse.rightPressed) {
        const tx = mouse.rightPressed ? pointer.x - me.x : ball.x - me.x;
        const ty = mouse.rightPressed ? pointer.y - me.y : ball.y - me.y;
        if (startSlide(me, tx, ty)) match.events.push({ type: 'slide', player: me });
      }
      if (input.wasPressed('switch') || input.wasPressed('pass')) {
        const next = nearestTo(team, ball.x, ball.y, me);
        if (next) { setControlled(match, next); state.switchCooldown = 1.2; }
      }
      if (mouse.leftPressed) {
        const next = nearestTo(team, pointer.x, pointer.y);
        if (next) { setControlled(match, next); state.switchCooldown = 1.5; }
      }
    }

    if (state.charging) {
      state.charge = Math.min(1, state.charge + dt / BALL.chargeTime);
      const releasedKey = !state.chargeByMouse && !input.isDown('shoot');
      const releasedMouse = state.chargeByMouse && !mouse.right;
      if (ball.owner !== me) {
        state.charging = false;
      } else if (releasedKey || releasedMouse || state.charge >= 1) {
        const gx = team.dir > 0 ? PITCH.length : 0;
        let ty;
        if (state.chargeByMouse) ty = clamp(pointer.y, PITCH.width / 2 - PITCH.goalHalfWidth - 3, PITCH.width / 2 + PITCH.goalHalfWidth + 3);
        else ty = PITCH.width / 2 + dir.y * (PITCH.goalHalfWidth - 0.6) + (dir.y === 0 ? (me.y < PITCH.width / 2 ? 1.5 : -1.5) : 0);
        const power = 0.35 + state.charge * 0.65;
        const wobble = (Math.random() - 0.5) * (state.charge > 0.92 ? 3.5 : 1.2) * (me.stamina < PLAYER.tiredBelow ? 2 : 1);
        const curl = dir.x * team.dir < -0.2 ? 0 : (me.y - PITCH.width / 2) * 0.25;
        shootAt(ball, me, gx, ty + wobble, power, curl);
        match.noteShot(me, gx, ty + wobble);
        state.charging = false;
        state.charge = 0;
      }
    }
  }

  return { control, state, setControlled };
}

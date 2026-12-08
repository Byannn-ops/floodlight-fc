// Floodlight FC: boot, the fixed-step game loop, screens (title, match, pause, full time), and the
// match's events turned into sound, effects, banners and camera moves.
import { STEP, PITCH } from './config.js';
import { createInput } from './input.js';
import { createMatch, stepMatch, matchMinute } from './match.js';
import { createControls } from './controls.js';
import { createCamera, updateCamera, unproject, snapCamera } from './camera.js';
import { bakeStadium, makeCrowd } from './stadium.js';
import { renderScene } from './render.js';
import { drawHud } from './hud.js';
import { createFx, stepFx, spawnConfetti, spawnTurf, spawnSparks } from './fx.js';
import { createMenu, drawTitle, drawPause, drawFullTime, hitButton } from './menu.js';
import { CLUBS } from './teams.js';
import * as audio from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const camera = createCamera();
const menu = createMenu();
const fx = createFx();
const baked = bakeStadium();

const game = {
  screen: 'title',
  match: null,
  fans: null,
  controls: null,
  banner: { text: '', sub: '', colour: 'rgba(0,0,0,0.6)', time: 0, life: 0 },
  ticker: { text: '', time: 0 },
  time: 0,
};

function resize(fixedWidth, fixedHeight) {
  const dpr = fixedWidth ? 1 : Math.min(2, window.devicePixelRatio || 1);
  const w = fixedWidth ?? window.innerWidth;
  const h = fixedHeight ?? window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  if (fixedWidth) { canvas.style.width = `${w}px`; canvas.style.height = `${h}px`; }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  camera.width = w;
  camera.height = h;
}

function newMatch(humanTeam) {
  const s = menu.settings;
  const match = createMatch({ home: s.home, away: s.away, humanTeam, difficulty: s.difficulty, lengthIndex: s.length });
  game.match = match;
  game.fans = makeCrowd(CLUBS[s.home].shirt, CLUBS[s.away].shirt);
  game.controls = humanTeam >= 0 ? createControls(input, (x, y) => unproject(camera, x, y)) : null;
  fx.particles.length = 0;
  snapCamera(camera, match.ball.x, match.ball.y);
  game.banner.text = '';
  return match;
}

function showBanner(text, sub, colour, life = 2.4) {
  Object.assign(game.banner, { text, sub, colour, time: 0, life });
}

function showTicker(text) {
  game.ticker.text = text;
  game.ticker.time = 2.2;
}

const RESTART_NAMES = { corner: 'CORNER', throw: 'THROW-IN', goalkick: 'GOAL KICK', kickoff: 'KICK-OFF' };

/** Turn the match's events into sound, particles, banners and words for screen readers. */
function handleEvents(match, live) {
  for (const event of match.events) {
    switch (event.type) {
      case 'pass': if (live) audio.playKick(0.35); break;
      case 'shot':
        if (live) audio.playKick(1);
        spawnTurf(fx, match.ball.x, match.ball.y, 6);
        break;
      case 'bounce': if (live) audio.playBounce(); break;
      case 'post':
        if (live) { audio.playPost(); audio.playOoh(); }
        spawnSparks(fx, match.ball.x, match.ball.y, match.ball.z);
        camera.shake = 0.4;
        showTicker('OFF THE WOODWORK!');
        break;
      case 'net': if (live) audio.playNet(); break;
      case 'tackle':
        if (live) audio.playTackle();
        spawnTurf(fx, event.tackler.x, event.tackler.y, 10);
        break;
      case 'slide': spawnTurf(fx, event.player.x, event.player.y, 12); break;
      case 'won': showTicker(`BALL WON · ${event.player.short.toUpperCase()}`); break;
      case 'save':
        if (live) audio.playOoh();
        showTicker(event.caught ? `SAVE! · ${event.player.short.toUpperCase()}` : `PARRIED · ${event.player.short.toUpperCase()}`);
        break;
      case 'nearmiss': if (live) audio.playOoh(); showTicker('JUST WIDE!'); break;
      case 'whistle': if (live) audio.playWhistle(event.blasts, event.long); break;
      case 'restart':
        if (event.kind !== 'kickoff') showTicker(`${RESTART_NAMES[event.kind]} · ${match.teams[event.team].club.short}`);
        break;
      case 'tactic': showTicker(`TACTIC: ${event.name.toUpperCase()}`); break;
      case 'goal': {
        const team = match.teams[event.team];
        if (live) audio.playRoar();
        const gx = team.dir > 0 ? PITCH.length : 0;
        spawnConfetti(fx, gx - team.dir * 8, PITCH.width / 2, [team.club.shirt, team.club.trim, '#ffffff']);
        camera.shake = 1;
        showBanner('GOAL!', `${event.name.toUpperCase()} ${Math.max(1, Math.ceil(match.clock))}'  ·  ${match.teams[0].club.short} ${match.teams[0].score} - ${match.teams[1].score} ${match.teams[1].club.short}`, hexAlpha(team.club.shirt, 0.88), 3);
        status.textContent = `Goal for ${team.club.name}, scored by ${event.name}. ${match.teams[0].score} to ${match.teams[1].score}.`;
        break;
      }
      case 'halftime':
        showBanner('HALF TIME', `${match.teams[0].club.short} ${match.teams[0].score} - ${match.teams[1].score} ${match.teams[1].club.short}`, 'rgba(20,30,70,0.88)', 3.2);
        status.textContent = 'Half time.';
        break;
      case 'fulltime':
        if (live) audio.playRoar();
        status.textContent = `Full time: ${match.teams[0].club.name} ${match.teams[0].score}, ${match.teams[1].club.name} ${match.teams[1].score}.`;
        break;
      default: break;
    }
  }
  match.events.length = 0;
}

function hexAlpha(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** One fixed step of whatever screen is up. */
function step(dt) {
  game.time += dt;
  const match = game.match;
  if (game.screen === 'pause') return;
  const slow = match.slowmo > 0 ? 0.35 : 1;
  const control = game.screen === 'play' && game.controls ? game.controls.control : null;
  stepMatch(match, dt * slow, control);
  handleEvents(match, game.screen !== 'title');
  stepFx(fx, dt * slow);
  const focus = match.phase === 'goal' && match.goalScorer ? match.goalScorer : match.ball;
  updateCamera(camera, focus, dt, game.viewMetres ?? (game.screen === 'title' ? 62 : 50));
  audio.setCrowdExcitement(match.phase === 'goal' ? 1 : match.excitement);
  if (game.banner.text) {
    game.banner.time += dt;
    if (game.banner.time > game.banner.life) game.banner.text = '';
  }
  game.ticker.time = Math.max(0, game.ticker.time - dt);
  if (game.screen === 'play' && match.phase === 'fulltime') game.screen = 'fulltime';
  if (game.screen === 'title' && match.phase === 'fulltime') newMatch(-1);
}

function handleMenuInput() {
  const mouse = input.mouse;
  const s = menu.settings;
  const clicked = mouse.leftPressed ? hitButton(menu, mouse.x, mouse.y) : null;
  if (input.wasPressed('mute')) audio.toggleMute();

  if (game.screen === 'title') {
    const cycle = (key, delta) => {
      let next = (s[key] + delta + CLUBS.length) % CLUBS.length;
      const other = key === 'home' ? s.away : s.home;
      if (next === other) next = (next + delta + CLUBS.length) % CLUBS.length;
      s[key] = next;
      newMatch(-1);
    };
    if (clicked === 'home-prev' || input.wasPressed('left')) cycle('home', -1);
    if (clicked === 'home-next' || input.wasPressed('right')) cycle('home', 1);
    if (clicked === 'away-prev' || input.wasPressed('up')) cycle('away', -1);
    if (clicked === 'away-next' || input.wasPressed('down')) cycle('away', 1);
    if (clicked && clicked.startsWith('diff-')) s.difficulty = Number(clicked.slice(5));
    if (clicked && clicked.startsWith('len-')) s.length = Number(clicked.slice(4));
    if (clicked === 'start' || input.wasPressed('confirm') || input.wasPressed('pass')) {
      audio.unlockAudio();
      newMatch(0);
      game.screen = 'play';
      showBanner('KICK OFF', `${CLUBS[s.home].name} v ${CLUBS[s.away].name}`, 'rgba(20,30,70,0.85)', 1.8);
      status.textContent = `Kick off: ${CLUBS[s.home].name} against ${CLUBS[s.away].name}.`;
    }
  } else if (game.screen === 'play') {
    if (mouse.leftPressed || mouse.rightPressed) audio.unlockAudio();
    if (input.wasPressed('pause')) game.screen = 'pause';
  } else if (game.screen === 'pause') {
    if (clicked === 'resume' || input.wasPressed('pause') || input.wasPressed('confirm')) game.screen = 'play';
    if (clicked === 'quit') { game.screen = 'title'; newMatch(-1); }
  } else if (game.screen === 'fulltime') {
    if (clicked === 'rematch' || input.wasPressed('confirm')) {
      newMatch(0);
      game.screen = 'play';
      showBanner('KICK OFF', 'Rematch!', 'rgba(20,30,70,0.85)', 1.6);
    }
    if (clicked === 'quit' || input.wasPressed('pause')) { game.screen = 'title'; newMatch(-1); }
  }
}

function draw() {
  const view = { camera, match: game.match, baked, fans: game.fans, fx, controls: game.screen === 'play' ? game.controls : null, banner: game.banner, ticker: game.ticker };
  renderScene(ctx, view);
  if (game.screen === 'title') {
    drawTitle(ctx, menu, camera.width, camera.height, input.mouse, game.time);
    return;
  }
  drawHud(ctx, view);
  if (game.screen === 'pause') drawPause(ctx, menu, camera.width, camera.height, input.mouse);
  if (game.screen === 'fulltime') drawFullTime(ctx, menu, game.match, camera.width, camera.height, input.mouse);
}

function boot() {
  window.floodlight = { game, camera, step, input, newMatch }; // handy from the console
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) {
    resize(1280, 720);
    const staged = stageShot(shot, Number(params.get('seed') || 1), { game, menu, newMatch, step, camera, fx, showBanner });
    draw();
    if (staged.after) staged.after(ctx);
    const out = document.createElement('pre');
    out.id = 'shot-data';
    out.textContent = canvas.toDataURL('image/jpeg', 0.86);
    document.body.appendChild(out);
    return;
  }
  resize();
  window.addEventListener('resize', () => resize());
  newMatch(-1);
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    accumulator += Math.min(0.1, (now - last) / 1000);
    last = now;
    // Presses are read once, by the first step of a frame that has one (a fast screen has frames with none).
    if (accumulator >= STEP) {
      handleMenuInput();
      while (accumulator >= STEP) {
        step(STEP);
        accumulator -= STEP;
        input.endFrame();
      }
    }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  void matchMinute;
}

boot();

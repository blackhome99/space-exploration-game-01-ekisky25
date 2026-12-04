// STARLIGHT SALVAGE — bootstrap, game state and the main loop.
// One job: own the state, wire the modules together, run the frames.

import { CONFIG, VIEW_W, VIEW_H } from './config.js';
import { createSector, revealNearby } from './world.js';
import { createShip, stepShip, clampToSector, collideRocks } from './ship.js';
import {
  addLog,
  showBanner,
  tryInteract,
  updateHarvest,
  dockAction,
  sendDistress,
  towToBeacon,
  checkEnd,
} from './scan.js';
import { createInput, attachInput, flightInput, endFrame } from './input.js';
import { createAudio } from './audio.js';
import { createView, draw } from './render.js';
import { stageShot } from './shots.js';

function params() {
  const q = new URLSearchParams(window.location.search);
  return {
    seed: q.get('seed') ? parseInt(q.get('seed'), 10) || 1 : (Date.now() % 100000) + 1,
    shot: q.get('shot') || '',
  };
}

function newGame(seed) {
  const sector = createSector(seed);
  const ship = createShip(sector.beacon.x + 140, sector.beacon.y + 40);
  return {
    mode: 'title',
    seed,
    sector,
    ship,
    cargo: { alloys: 0, crystals: 0, data: 0 },
    credits: 0,
    sol: 0,
    time: 0,
    log: [],
    stats: { discoveries: 0, scanned: 0, harvested: 0, earned: 0 },
    banner: null,
    scanPulse: null,
    particles: [],
    navTarget: null,
    harvest: null,
    gameOverReason: '',
    hurtCooldown: 0,
    shot: '',
    uiButtons: [],
    camera: { x: sector.beacon.x, y: sector.beacon.y },
    view: createView(seed),
  };
}

function spawnExhaust(G) {
  const ship = G.ship;
  const back = ship.angle + Math.PI;
  for (let i = 0; i < 2; i++) {
    if (G.particles.length > 320) return;
    const spread = (Math.random() - 0.5) * 0.6;
    G.particles.push({
      x: ship.x + Math.cos(back) * 14,
      y: ship.y + Math.sin(back) * 14,
      vx: Math.cos(back + spread) * 90 + ship.vx * 0.3,
      vy: Math.sin(back + spread) * 90 + ship.vy * 0.3,
      life: 0.5,
      maxLife: 0.5,
      size: 1.5 + Math.random() * 2,
      color: Math.random() > 0.5 ? '#ffb454' : '#7fe7ff',
    });
  }
}

function spawnBurst(G, x, y, color, n = 26) {
  for (let i = 0; i < n; i++) {
    if (G.particles.length > 320) return;
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 120;
    G.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0.9,
      maxLife: 0.9,
      size: 1.5 + Math.random() * 2.5,
      color,
    });
  }
}

function updateParticles(G, dt) {
  for (const p of G.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 1.4 * dt;
    p.vy *= 1 - 1.4 * dt;
    p.life -= dt;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
}

function updateCamera(G, dt) {
  if (G.shot) return; // staged shots keep their framing
  const target = G.mode === 'title'
    ? {
      x: G.sector.beacon.x + Math.sin(G.time * 0.05) * 320,
      y: G.sector.beacon.y + Math.cos(G.time * 0.04) * 220,
    }
    : { x: G.ship.x, y: G.ship.y };
  const k = 1 - Math.exp(-4 * dt);
  G.camera.x += (target.x - G.camera.x) * k;
  G.camera.y += (target.y - G.camera.y) * k;
  G.camera.x = Math.max(VIEW_W / 2, Math.min(G.sector.width - VIEW_W / 2, G.camera.x));
  G.camera.y = Math.max(VIEW_H / 2, Math.min(G.sector.height - VIEW_H / 2, G.camera.y));
}

function screenToWorld(G, sx, sy) {
  return { x: sx + G.camera.x - VIEW_W / 2, y: sy + G.camera.y - VIEW_H / 2 };
}

export function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const { seed, shot } = params();
  const G = newGame(seed);
  const input = createInput();
  const audio = createAudio();
  G.audio = audio;
  G.input = input;
  window.__game = G; // debug hook for the screenshot driver

  if (shot) stageShot(G, shot);

  let lastBanner = null;

  const onKey = (k, down) => {
    if (!down) return;
    audio.resume();
    if (k === 'm') {
      audio.muted = !audio.muted;
      return;
    }
    if (G.mode === 'title' && (k === 'enter' || k === ' ')) {
      startGame(G);
      return;
    }
    if (G.mode === 'playing') {
      if (k === 'p' || k === 'escape') {
        G.mode = 'paused';
        audio.setThrust(false);
        return;
      }
      if (k === 'e') tryInteract(G);
      if (k === 't') sendDistress(G);
    } else if (G.mode === 'paused' && (k === 'p' || k === 'escape')) {
      G.mode = 'playing';
    } else if (G.mode === 'docked') {
      if (k === '1') dockAction(G, 'refuel');
      else if (k === '2') dockAction(G, 'repair');
      else if (k === '3') dockAction(G, 'sell');
      else if (k === 'e') dockAction(G, 'undock');
    } else if ((G.mode === 'victory' || G.mode === 'gameover') && k === 'r') {
      restart(G);
    }
  };

  const onClick = (sx, sy) => {
    audio.resume();
    if (G.mode === 'title') {
      startGame(G);
      return;
    }
    if (G.mode === 'docked') {
      for (const b of G.uiButtons) {
        if (b.enabled && sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
          dockAction(G, b.action);
          return;
        }
      }
      return;
    }
    if (G.mode === 'victory' || G.mode === 'gameover') {
      restart(G);
      return;
    }
    if (G.mode === 'playing') {
      const w = screenToWorld(G, sx, sy);
      input.navTarget = w;
      G.navTarget = w;
    }
  };

  attachInput(input, canvas, { onKey, onClick });

  function startGame(G) {
    G.mode = 'playing';
    addLog(G, 'Launched from BEACON. Charter: 3 xenocrystals before Sol 12.', 'info');
    audio.blip();
  }

  function restart(G) {
    const fresh = newGame((Date.now() % 100000) + 1);
    for (const key of Object.keys(fresh)) G[key] = fresh[key];
    G.audio = audio;
    G.input = input;
    G.mode = 'title';
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    G.time += dt;

    if (G.mode === 'playing') {
      G.sol += dt / CONFIG.solSeconds;
      const fi = flightInput(input, G.ship, G.camera, VIEW_W, VIEW_H);
      stepShip(G.ship, fi, dt);
      clampToSector(G.ship, G.sector.width, G.sector.height);
      audio.setThrust(G.ship.thrusting && !audio.muted);

      if (G.ship.thrusting) spawnExhaust(G);

      // Rock collisions.
      G.hurtCooldown = Math.max(0, G.hurtCooldown - dt);
      for (const f of G.sector.fields) {
        const hit = collideRocks(G.ship, f.rocks);
        if (hit && G.hurtCooldown <= 0) {
          G.hurtCooldown = 0.8;
          G.ship.hull -= 8;
          spawnBurst(G, G.ship.x, G.ship.y, '#ff6b6b', 14);
          audio.alarm();
          addLog(G, 'Hull struck a rock (-8).', 'warn');
          if (G.ship.hull <= 0) {
            G.ship.hull = 0;
            towToBeacon(G, 'Hull breached — towed to BEACON.');
          }
          break;
        }
      }

      // Sensor sweep reveals hidden sites.
      const found = revealNearby(G.sector, G.ship.x, G.ship.y);
      if (found) {
        addLog(G, `Sensor contact: ${found.name} (${found.kind}).`, 'scan');
        showBanner(G, 'NEW CONTACT', found.name);
        audio.blip();
      }

      updateHarvest(G, dt, input.keys.has('e'));
      updateParticles(G, dt);

      if (G.scanPulse) {
        G.scanPulse.r += 260 * dt;
        if (G.scanPulse.r >= G.scanPulse.max) G.scanPulse = null;
      }
      if (G.banner && G.banner !== lastBanner) {
        spawnBurst(G, G.ship.x, G.ship.y, '#ffd76a', 22);
        lastBanner = G.banner;
      }

      // Staged shots hold their moment: keep the flame, pulse and banner.
      if (G.shot === 'play') {
        G.ship.thrusting = true;
        spawnExhaust(G);
      }
      if (G.shot === 'scan') {
        const relay = G.sector.sites.find((s) => s.name === 'Ancient Relay');
        if (!G.scanPulse && relay) {
          G.scanPulse = { x: relay.x, y: relay.y, r: relay.radius + 90, base: relay.radius, max: relay.radius + 260 };
        }
        if (!G.banner || G.time > G.banner.until) {
          showBanner(G, 'XENOCRYSTAL SECURED', `2 of ${CONFIG.crystalsNeeded} for the charter`);
        }
      }

      checkEnd(G);
    } else if (G.mode === 'docked' || G.mode === 'victory' || G.mode === 'gameover') {
      updateParticles(G, dt);
      if (G.scanPulse) {
        G.scanPulse.r += 260 * dt;
        if (G.scanPulse.r >= G.scanPulse.max) G.scanPulse = null;
      }
    }

    updateCamera(G, dt);
    draw(G, ctx);
    endFrame(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

boot();

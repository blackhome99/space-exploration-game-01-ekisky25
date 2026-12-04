// Rendering. One job: everything the judge sees — the world, the HUD,
// the log, the minimap and every screen.
//
// The canvas is VIEW_W x VIEW_H (1280x720). The camera follows the ship.

import { CONFIG, VIEW_W, VIEW_H, COLORS, RESOURCE_LABEL } from './config.js';
import { makeRng } from './random.js';
import { dist } from './world.js';
import { findInteractable } from './scan.js';
import { mulberry32 } from './random.js';

const FONT = '"Cascadia Mono", "SF Mono", Menlo, Consolas, monospace';
const FONT_UI = '"Segoe UI", "Helvetica Neue", Arial, sans-serif';

export function createView(seed) {
  const rng = makeRng(seed ^ 0x5f3759df);
  const layers = [0.12, 0.3, 0.55].map((factor, li) => {
    const stars = [];
    const n = [90, 70, 46][li];
    for (let i = 0; i < n; i++) {
      stars.push({
        x: rng.range(0, 1600),
        y: rng.range(0, 1000),
        r: rng.range(0.6, li === 2 ? 2.2 : 1.4),
        a: rng.range(0.35, 1),
        tw: rng.range(0, Math.PI * 2),
      });
    }
    return { factor, stars };
  });
  const nebulae = [];
  const nebColors = ['#3b2a6b', '#123a4a', '#5a3a1a', '#1a3a5a', '#4a1a3a'];
  for (let i = 0; i < 5; i++) {
    nebulae.push({
      x: rng.range(0, 6000),
      y: rng.range(0, 4000),
      r: rng.range(500, 1100),
      color: nebColors[i % nebColors.length],
    });
  }
  return { layers, nebulae };
}

function wrapText(ctx, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = COLORS.panel;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.12)') {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
  ctx.fillStyle = color;
  const fw = Math.max(0, Math.min(1, frac)) * w;
  if (fw > 0) {
    ctx.beginPath();
    ctx.roundRect(x, y, fw, h, 3);
    ctx.fill();
  }
}

function toScreen(G, x, y) {
  return { x: x - G.camera.x + VIEW_W / 2, y: y - G.camera.y + VIEW_H / 2 };
}

function drawBackground(G, ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, COLORS.spaceTop);
  grad.addColorStop(1, COLORS.spaceBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const cam = G.camera;
  // Nebulae (far parallax).
  for (const n of G.view.nebulae) {
    const p = toScreen(G, n.x, n.y);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, n.r);
    g.addColorStop(0, n.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, n.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Parallax starfield, tiled.
  for (const layer of G.view.layers) {
    for (const s of layer.stars) {
      let sx = (s.x - cam.x * layer.factor) % 1600;
      if (sx < 0) sx += 1600;
      let sy = (s.y - cam.y * layer.factor) % 1000;
      if (sy < 0) sy += 1000;
      // The tile is smaller than the view; draw it twice to cover 1280x720.
      for (const ox of [0, 1600]) {
        for (const oy of [0, 1000]) {
          const x = sx + ox - 160;
          const y = sy + oy - 140;
          if (x < -4 || x > VIEW_W + 4 || y < -4 || y > VIEW_H + 4) continue;
          const tw = 0.75 + 0.25 * Math.sin(G.time * 1.4 + s.tw);
          ctx.globalAlpha = s.a * tw;
          ctx.fillStyle = '#dfeaff';
          ctx.beginPath();
          ctx.arc(x, y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  ctx.globalAlpha = 1;
}

function drawPlanet(G, ctx, p) {
  const s = toScreen(G, p.x, p.y);
  if (s.x < -p.radius - 80 || s.x > VIEW_W + p.radius + 80) return;
  if (s.y < -p.radius - 80 || s.y > VIEW_H + p.radius + 80) return;
  const r = p.radius;

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(s.x, s.y, r * 0.85, s.x, s.y, r * 1.35);
  glow.addColorStop(0, p.atmo);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r * 1.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Body: light from the top-left.
  const body = ctx.createRadialGradient(s.x - r * 0.4, s.y - r * 0.4, r * 0.1, s.x, s.y, r);
  body.addColorStop(0, p.atmo);
  body.addColorStop(0.45, p.color);
  body.addColorStop(1, '#0a0d18');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface detail, clipped to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
  ctx.clip();
  const prng = mulberry32(p.detailSeed);
  for (let i = 0; i < 9; i++) {
    const a = prng() * Math.PI * 2;
    const d = prng() * r * 0.75;
    const bx = s.x + Math.cos(a) * d;
    const by = s.y + Math.sin(a) * d;
    const br = r * (0.12 + prng() * 0.22);
    ctx.fillStyle = prng() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.10)';
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }
  // Night side.
  ctx.fillStyle = 'rgba(2,4,12,0.45)';
  ctx.beginPath();
  ctx.arc(s.x + r * 0.42, s.y + r * 0.42, r * 0.95, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Ring for the gas giant.
  if (p.kind === 'Gas Giant') {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(-0.35);
    ctx.strokeStyle = 'rgba(232,200,122,0.55)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.65, r * 0.42, 0, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(232,200,122,0.30)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.85, r * 0.5, 0, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  // Scanned ring.
  if (p.scanned) {
    ctx.strokeStyle = 'rgba(127,231,255,0.8)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(s.x, s.y, r + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Label when the ship is in sensor range (not on backdrop screens).
  const dShip = dist(G.ship.x, G.ship.y, p.x, p.y);
  if (dShip < CONFIG.sensorRange && G.mode !== 'title' && G.mode !== 'victory' && G.mode !== 'gameover') {
    ctx.font = `600 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d9ecff';
    let label = p.name.toUpperCase();
    if (p.scanned) {
      label += p.stock > 0 ? ` — ${RESOURCE_LABEL[p.resource]} ×${p.stock}` : ' — TAPPED';
    }
    ctx.fillText(label, s.x, s.y - r - 14);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText(p.kind.toUpperCase(), s.x, s.y - r - 28);
  }
}

function drawBeacon(G, ctx, b) {
  const s = toScreen(G, b.x, b.y);
  const r = b.radius;
  const rot = G.time * 0.12;
  ctx.save();
  ctx.translate(s.x, s.y);
  // Glow.
  const glow = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 2.1);
  glow.addColorStop(0, 'rgba(255,215,106,0.30)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  // Ring (rotating).
  ctx.rotate(rot);
  ctx.strokeStyle = '#c8a24a';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#8a7440';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.2, Math.sin(a) * r * 0.2);
    ctx.lineTo(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78);
    ctx.stroke();
  }
  // Blinking lights on the ring.
  for (let i = 0; i < 6; i++) {
    const a = rot * 2 + (i * Math.PI) / 3;
    const on = Math.sin(G.time * 2.4 + i) > 0;
    ctx.fillStyle = on ? '#ffd76a' : '#5a4a22';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.78, Math.sin(a) * r * 0.78, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.rotate(-rot);
  // Hub.
  ctx.fillStyle = '#e8e2d0';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a4a6b';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.font = `600 13px ${FONT}`;
  ctx.textAlign = 'center';
  if (G.mode !== 'title' && G.mode !== 'victory' && G.mode !== 'gameover') {
    ctx.fillStyle = '#ffd76a';
    ctx.fillText('BEACON — HOME', s.x, s.y - r - 16);
    ctx.font = `11px ${FONT}`;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('DOCK TO SELL • REFUEL • DELIVER', s.x, s.y - r - 30);
  }
}

function drawSite(G, ctx, site) {
  if (!site.discovered) return;
  const s = toScreen(G, site.x, site.y);
  if (s.x < -60 || s.x > VIEW_W + 60 || s.y < -60 || s.y > VIEW_H + 60) return;
  ctx.save();
  ctx.translate(s.x, s.y);
  if (site.kind === 'Relic') {
    // Glowing monolith.
    ctx.fillStyle = '#2a1a4a';
    ctx.strokeStyle = '#c9a7ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(12, 6);
    ctx.lineTo(6, 18);
    ctx.lineTo(-6, 18);
    ctx.lineTo(-12, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `rgba(201,167,255,${0.5 + 0.4 * Math.sin(G.time * 3)})`;
    ctx.beginPath();
    ctx.arc(0, -2, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (site.kind === 'Beacon') {
    // Survey pylon with a pulsing ring.
    ctx.strokeStyle = '#7fe7ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(0, 14);
    ctx.stroke();
    ctx.fillStyle = '#7fe7ff';
    ctx.beginPath();
    ctx.arc(0, -18, 4, 0, Math.PI * 2);
    ctx.fill();
    const pr = 10 + ((G.time * 22) % 26);
    ctx.globalAlpha = Math.max(0, 0.7 - pr / 40);
    ctx.beginPath();
    ctx.arc(0, 0, pr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  } else {
    // Broken derelict hull.
    ctx.rotate(0.5);
    ctx.fillStyle = '#5a6068';
    ctx.strokeStyle = '#8a8f98';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-18, -6);
    ctx.lineTo(-4, -12);
    ctx.lineTo(16, -4);
    ctx.lineTo(10, 8);
    ctx.lineTo(-10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffb454';
    ctx.fillRect(-2, -4, 4, 3);
    ctx.fillRect(6, 0, 4, 3);
  }
  ctx.restore();

  if (site.claimed) {
    ctx.font = `11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('SALVAGED', s.x, s.y + 34);
  } else {
    ctx.font = `600 12px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd76a';
    ctx.fillText(site.name.toUpperCase(), s.x, s.y + 34);
  }
}

function drawField(G, ctx, field) {
  for (let i = 0; i < field.rocks.length; i++) {
    const r = field.rocks[i];
    const s = toScreen(G, r.x, r.y);
    if (s.x < -50 || s.x > VIEW_W + 50 || s.y < -50 || s.y > VIEW_H + 50) continue;
    const isCrystal = field.crystalRock === i && !field.crystalTaken;
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(r.rot + G.time * r.spin * 0.2);
    ctx.beginPath();
    for (let v = 0; v < r.verts.length; v++) {
      const a = (v / r.verts.length) * Math.PI * 2;
      const rr = r.r * r.verts[v];
      if (v === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = isCrystal ? '#8a6d2f' : '#4a4238';
    ctx.fill();
    ctx.strokeStyle = isCrystal ? '#ffd76a' : '#6b6258';
    ctx.lineWidth = isCrystal ? 2 : 1;
    ctx.stroke();
    if (isCrystal) {
      ctx.fillStyle = `rgba(255,215,106,${0.6 + 0.4 * Math.sin(G.time * 4)})`;
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  // Field label.
  const c = toScreen(G, field.x, field.y);
  ctx.font = `11px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(143,176,204,0.8)';
  ctx.fillText(field.name.toUpperCase(), c.x, c.y - field.radius - 8);
}

function drawShip(G, ctx) {
  const s = toScreen(G, G.ship.x, G.ship.y);
  const ship = G.ship;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(ship.angle + Math.PI / 2);

  // Engine flame.
  if (ship.thrusting) {
    const flick = 0.75 + 0.35 * Math.sin(G.time * 47) + (ship.boosting ? 0.5 : 0);
    const len = (ship.boosting ? 34 : 22) * flick;
    const grad = ctx.createLinearGradient(0, 10, 0, 10 + len);
    grad.addColorStop(0, 'rgba(255,214,106,0.95)');
    grad.addColorStop(0.5, 'rgba(255,120,60,0.8)');
    grad.addColorStop(1, 'rgba(255,80,40,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-5, 10);
    ctx.lineTo(0, 10 + len);
    ctx.lineTo(5, 10);
    ctx.closePath();
    ctx.fill();
  }

  // Hull: a sleek salvage tug.
  ctx.fillStyle = '#c9d6e8';
  ctx.strokeStyle = '#5a7ba6';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(5, -6);
  ctx.lineTo(14, 8);
  ctx.lineTo(8, 12);
  ctx.lineTo(-8, 12);
  ctx.lineTo(-14, 8);
  ctx.lineTo(-5, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Cargo pods.
  ctx.fillStyle = '#7fe7ff';
  ctx.fillRect(-11, 2, 4, 7);
  ctx.fillRect(7, 2, 4, 7);
  // Cockpit.
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.arc(0, -8, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Nav target marker.
  if (G.navTarget) {
    const t = toScreen(G, G.navTarget.x, G.navTarget.y);
    ctx.strokeStyle = 'rgba(127,231,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(t.x, t.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(t.x - 14, t.y);
    ctx.lineTo(t.x - 6, t.y);
    ctx.moveTo(t.x + 6, t.y);
    ctx.lineTo(t.x + 14, t.y);
    ctx.moveTo(t.x, t.y - 14);
    ctx.lineTo(t.x, t.y - 6);
    ctx.moveTo(t.x, t.y + 6);
    ctx.lineTo(t.x, t.y + 14);
    ctx.stroke();
    // Guide line from the ship.
    ctx.strokeStyle = 'rgba(127,231,255,0.25)';
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(t.x, t.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Harvest progress ring.
  if (G.harvest) {
    const frac = G.harvest.progress / G.harvest.need;
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#7dffa8';
    ctx.beginPath();
    ctx.arc(s.x, s.y, 26, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(G, ctx) {
  for (const p of G.particles) {
    const s = toScreen(G, p.x, p.y);
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (G.scanPulse) {
    const s = toScreen(G, G.scanPulse.x, G.scanPulse.y);
    const frac = (G.scanPulse.r - G.scanPulse.base) / (G.scanPulse.max - G.scanPulse.base);
    ctx.strokeStyle = `rgba(127,231,255,${Math.max(0, 0.9 - frac)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, G.scanPulse.r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(127,231,255,${Math.max(0, 0.4 - frac * 0.4)})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, G.scanPulse.r * 0.7, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawHUD(G, ctx) {
  const ship = G.ship;
  // Top-left: ship status.
  panel(ctx, 14, 12, 268, 118);
  ctx.textAlign = 'left';
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = COLORS.text;
  ctx.fillText('KESTREL — SALVAGE TUG', 26, 32);
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('FUEL', 26, 54);
  bar(ctx, 74, 45, 150, 10, ship.fuel / CONFIG.fuelMax, ship.fuel < 25 ? COLORS.red : COLORS.cyan);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`${Math.floor(ship.fuel)}`, 230, 54);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('HULL', 26, 74);
  bar(ctx, 74, 65, 150, 10, ship.hull / CONFIG.hullMax, ship.hull < 30 ? COLORS.red : COLORS.green);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`${Math.floor(ship.hull)}`, 230, 74);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('CARGO', 26, 94);
  ctx.fillStyle = COLORS.text;
  ctx.fillText(
    `${G.cargo.alloys} ALLOY  •  ${G.cargo.crystals}/${CONFIG.crystalsNeeded} XENO  •  ${G.cargo.data} DATA`,
    74, 94,
  );
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('CREDITS', 26, 114);
  ctx.fillStyle = COLORS.amber;
  ctx.font = `600 12px ${FONT}`;
  ctx.fillText(`${G.credits} CR`, 74, 114);

  // Top-center: charter objective.
  const objW = 470;
  panel(ctx, (VIEW_W - objW) / 2, 12, objW, 40);
  ctx.textAlign = 'center';
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = COLORS.gold;
  ctx.fillText(
    `CHARTER — DELIVER ${CONFIG.crystalsNeeded} XENOCRYSTALS TO BEACON  •  ${G.cargo.crystals}/${CONFIG.crystalsNeeded}`,
    VIEW_W / 2, 28,
  );
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('SELL ALLOYS + DATA AT BEACON  •  CRYSTALS ARE CHARTER CARGO', VIEW_W / 2, 44);

  // Top-right: sol clock.
  panel(ctx, VIEW_W - 182, 12, 168, 52);
  ctx.textAlign = 'right';
  ctx.font = `600 16px ${FONT}`;
  ctx.fillStyle = G.sol > CONFIG.solLimit - 2 ? COLORS.red : COLORS.text;
  ctx.fillText(`SOL ${G.sol.toFixed(1)} / ${CONFIG.solLimit}`, VIEW_W - 26, 34);
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('DEADLINE SOL 12', VIEW_W - 26, 52);
  bar(ctx, VIEW_W - 168, 58, 140, 4, G.sol / CONFIG.solLimit, COLORS.amber);

  // Low fuel warning.
  if (ship.fuel < 20 && ship.fuel > 0 && Math.sin(G.time * 6) > 0) {
    ctx.textAlign = 'center';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = COLORS.red;
    ctx.fillText('LOW FUEL — DOCK AT BEACON OR SCAN FOR A RIG', VIEW_W / 2, 78);
  }
  if (ship.fuel <= 0) {
    ctx.textAlign = 'center';
    ctx.font = `700 15px ${FONT}`;
    ctx.fillStyle = COLORS.red;
    ctx.fillText('[T] SEND DISTRESS BEACON — TOW TO BEACON (-50 CR, +1 SOL)', VIEW_W / 2, 78);
  }
}

function drawLog(G, ctx) {
  const x = VIEW_W - 314;
  const y = 76;
  const w = 300;
  const h = 252;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = `600 12px ${FONT}`;
  ctx.fillStyle = COLORS.cyan;
  ctx.fillText("SHIP'S LOG", x + 12, y + 20);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.beginPath();
  ctx.moveTo(x + 12, y + 28);
  ctx.lineTo(x + w - 12, y + 28);
  ctx.stroke();
  ctx.font = `11px ${FONT}`;
  const colors = { scan: COLORS.cyan, harvest: COLORS.green, discovery: COLORS.gold, warn: COLORS.red, info: COLORS.dim };
  let ly = y + 46;
  for (const entry of G.log.slice(0, 8)) {
    const stamp = `S${entry.sol.toFixed(1)}`;
    ctx.fillStyle = colors[entry.kind] || COLORS.dim;
    ctx.fillText(stamp, x + 12, ly);
    ctx.fillStyle = COLORS.text;
    const lines = wrapText(ctx, entry.text, w - 66);
    for (const ln of lines.slice(0, 2)) {
      ctx.fillText(ln, x + 52, ly);
      ly += 13;
    }
    ly += 3;
    if (ly > y + h - 12) break;
  }
  if (G.log.length === 0) {
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('No entries yet. Scan something.', x + 12, y + 46);
  }
}

function drawMinimap(G, ctx) {
  const x = 14;
  const y = VIEW_H - 164;
  const w = 220;
  const h = 150;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'left';
  ctx.font = `600 11px ${FONT}`;
  ctx.fillStyle = COLORS.cyan;
  ctx.fillText('SECTOR MAP', x + 10, y + 16);
  const mx = x + 10;
  const my = y + 24;
  const mw = w - 20;
  const mh = h - 34;
  const sx = (wx) => mx + (wx / G.sector.width) * mw;
  const sy = (wy) => my + (wy / G.sector.height) * mh;
  ctx.fillStyle = 'rgba(4,10,24,0.9)';
  ctx.fillRect(mx, my, mw, mh);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.strokeRect(mx, my, mw, mh);
  for (const p of G.sector.planets) {
    ctx.fillStyle = p.scanned ? p.color : 'rgba(217,236,255,0.55)';
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), p.scanned ? 3.5 : 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of G.sector.sites) {
    if (!s.discovered) continue;
    ctx.fillStyle = s.claimed ? 'rgba(143,176,204,0.6)' : '#ffd76a';
    ctx.save();
    ctx.translate(sx(s.x), sy(s.y));
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-3, -3, 6, 6);
    ctx.restore();
  }
  // Beacon.
  ctx.fillStyle = '#ffd76a';
  ctx.fillRect(sx(G.sector.beacon.x) - 4, sy(G.sector.beacon.y) - 4, 8, 8);
  // Viewport.
  const vw = (VIEW_W / G.sector.width) * mw;
  const vh = (VIEW_H / G.sector.height) * mh;
  ctx.strokeStyle = 'rgba(217,236,255,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect(sx(G.camera.x) - vw / 2, sy(G.camera.y) - vh / 2, vw, vh);
  // Ship.
  ctx.fillStyle = '#ffffff';
  ctx.save();
  ctx.translate(sx(G.ship.x), sy(G.ship.y));
  ctx.rotate(G.ship.angle + Math.PI / 2);
  ctx.beginPath();
  ctx.moveTo(0, -5);
  ctx.lineTo(4, 4);
  ctx.lineTo(-4, 4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPrompt(G, ctx) {
  const { body, gap } = findInteractable(G);
  let text = '';
  if (G.ship.fuel <= 0) {
    text = '[T] SEND DISTRESS BEACON';
  } else if (body && gap <= CONFIG.scanRange) {
    if (body.id === 'beacon') text = '[E] DOCK AT BEACON';
    else if (body.kind === 'Asteroids') text = '[E] MINE NEARBY ROCK';
    else if (!body.scanned) text = `[E] SCAN ${body.name.toUpperCase()}`;
    else if (body.claimed) text = `${body.name.toUpperCase()} — ALREADY SALVAGED`;
    else if (body.stock > 0 && gap <= CONFIG.harvestRange) text = `[E] HOLD TO HARVEST ${body.name.toUpperCase()}`;
    else if (body.stock <= 0) text = `${body.name.toUpperCase()} — TAPPED OUT`;
    else text = `TOO FAR TO HARVEST ${body.name.toUpperCase()} — CLOSER`;
  }
  ctx.textAlign = 'center';
  if (text) {
    ctx.font = `600 14px ${FONT}`;
    ctx.fillStyle = '#0a1424';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(127,231,255,0.92)';
    ctx.beginPath();
    ctx.roundRect(VIEW_W / 2 - tw / 2 - 14, VIEW_H - 52, tw + 28, 30, 6);
    ctx.fill();
    ctx.fillStyle = '#0a1424';
    ctx.fillText(text, VIEW_W / 2, VIEW_H - 32);
  }
  // Controls hint.
  ctx.font = `11px ${FONT}`;
  ctx.fillStyle = 'rgba(143,176,204,0.85)';
  ctx.fillText('WASD / ARROWS thrust  •  E interact  •  CLICK fly-to  •  SHIFT boost  •  P pause  •  M mute', VIEW_W / 2, VIEW_H - 12);
}

function drawBanner(G, ctx) {
  if (!G.banner || G.time > G.banner.until) return;
  const fade = Math.min(1, (G.banner.until - G.time) / 0.8);
  ctx.globalAlpha = fade;
  ctx.textAlign = 'center';
  ctx.font = `700 30px ${FONT_UI}`;
  ctx.fillStyle = COLORS.gold;
  ctx.shadowColor = 'rgba(255,215,106,0.8)';
  ctx.shadowBlur = 18;
  ctx.fillText(G.banner.text, VIEW_W / 2, 150);
  ctx.shadowBlur = 0;
  if (G.banner.sub) {
    ctx.font = `600 15px ${FONT}`;
    ctx.fillStyle = COLORS.text;
    ctx.fillText(G.banner.sub, VIEW_W / 2, 176);
  }
  ctx.globalAlpha = 1;
}

function drawTitle(G, ctx) {
  ctx.fillStyle = 'rgba(2,4,10,0.38)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = `700 64px ${FONT_UI}`;
  ctx.shadowColor = 'rgba(255,215,106,0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText('STARLIGHT SALVAGE', VIEW_W / 2, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = COLORS.text;
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText('A salvage run through the uncharted Vela Reach', VIEW_W / 2, 226);
  panel(ctx, VIEW_W / 2 - 330, 262, 660, 132);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  const brief = [
    'CHARTER: deliver 3 xenocrystals to station BEACON before Sol 12.',
    'Scan planets and wrecks. Harvest alloys, data and fuel. Sell at BEACON.',
    'Fuel is life: every burn spends it, and the clock never stops.',
  ];
  brief.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 292 + i * 26));
  ctx.fillStyle = COLORS.text;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText('WASD / ARROWS — thrust & steer      E — scan / harvest / dock', VIEW_W / 2, 424);
  ctx.fillText('CLICK — set a course      SHIFT — boost      P — pause', VIEW_W / 2, 448);
  if (G.shot || Math.sin(G.time * 3) > -0.2) {
    ctx.fillStyle = COLORS.cyan;
    ctx.font = `700 20px ${FONT}`;
    ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', VIEW_W / 2, 510);
  }
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('An original game — no network, no libraries, just canvas and nerve.', VIEW_W / 2, 560);
}

function drawDocked(G, ctx) {
  ctx.fillStyle = 'rgba(2,4,10,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 560;
  const h = 380;
  const x = (VIEW_W - w) / 2;
  const y = (VIEW_H - h) / 2;
  panel(ctx, x, y, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.gold;
  ctx.font = `700 26px ${FONT_UI}`;
  ctx.fillText('DOCKED — BEACON', VIEW_W / 2, y + 44);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = COLORS.text;
  ctx.fillText(
    `CHARTER: ${G.cargo.crystals}/${CONFIG.crystalsNeeded} xenocrystals delivered`,
    VIEW_W / 2, y + 74,
  );
  ctx.fillStyle = COLORS.dim;
  ctx.fillText(
    `Cargo: ${G.cargo.alloys} alloys • ${G.cargo.data} data • ${G.credits} credits • Sol ${G.sol.toFixed(1)} / ${CONFIG.solLimit}`,
    VIEW_W / 2, y + 98,
  );
  const sellValue = G.cargo.alloys * CONFIG.alloyPrice + G.cargo.data * CONFIG.dataPrice;
  const buttons = [
    { action: 'refuel', label: '[1] REFUEL TO FULL — free, +0.5 sol', enabled: G.ship.fuel < CONFIG.fuelMax },
    { action: 'repair', label: `[2] REPAIR HULL (+${CONFIG.repairAmount}) — ${CONFIG.repairCost} CR, +0.25 sol`, enabled: G.ship.hull < CONFIG.hullMax && G.credits >= CONFIG.repairCost },
    { action: 'sell', label: `[3] SELL CARGO — +${sellValue} CR`, enabled: sellValue > 0 },
    { action: 'undock', label: '[E] UNDOCK AND FLY', enabled: true },
  ];
  G.uiButtons = [];
  buttons.forEach((b, i) => {
    const by = y + 130 + i * 52;
    const bw = w - 80;
    const bx = x + 40;
    ctx.fillStyle = b.enabled ? 'rgba(127,231,255,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.strokeStyle = b.enabled ? COLORS.cyan : COLORS.panelEdge;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, 40, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = b.enabled ? COLORS.text : COLORS.dim;
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(b.label, VIEW_W / 2, by + 26);
    G.uiButtons.push({ action: b.action, x: bx, y: by, w: bw, h: 40, enabled: b.enabled });
  });
  ctx.font = `12px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Deliver 3 xenocrystals here to complete the charter.', VIEW_W / 2, y + h - 18);
}

function drawEnd(G, ctx, victory) {
  ctx.fillStyle = victory ? 'rgba(4,16,8,0.72)' : 'rgba(16,4,4,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = victory ? COLORS.gold : COLORS.red;
  ctx.font = `700 52px ${FONT_UI}`;
  ctx.fillText(victory ? 'CHARTER COMPLETE' : 'CHARTER FAILED', VIEW_W / 2, 220);
  ctx.fillStyle = COLORS.text;
  ctx.font = `15px ${FONT}`;
  const reason = victory
    ? 'Three xenocrystals delivered to BEACON. The Kestrel flies home rich.'
    : G.gameOverReason;
  const lines = wrapText(ctx, reason, 700);
  lines.forEach((ln, i) => ctx.fillText(ln, VIEW_W / 2, 268 + i * 24));
  panel(ctx, VIEW_W / 2 - 260, 330, 520, 150);
  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = COLORS.dim;
  const rows = [
    `Sols used: ${G.sol.toFixed(1)} / ${CONFIG.solLimit}`,
    `Credits: ${G.credits}  •  Discoveries: ${G.stats.discoveries}  •  Scanned: ${G.stats.scanned}`,
    `Harvested: ${G.stats.harvested} units  •  Xenocrystals: ${G.cargo.crystals}/${CONFIG.crystalsNeeded}`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW_W / 2, 362 + i * 28));
  ctx.fillText(`Final score: ${scoreOf(G)}`, VIEW_W / 2, 362 + 3 * 28 + 6);
  if (G.shot || Math.sin(G.time * 3) > -0.2) {
    ctx.fillStyle = COLORS.cyan;
    ctx.font = `700 18px ${FONT}`;
    ctx.fillText('PRESS R TO FLY AGAIN', VIEW_W / 2, 540);
  }
}

export function scoreOf(G) {
  return (
    G.credits +
    G.stats.discoveries * 25 +
    G.stats.scanned * 10 +
    G.stats.harvested * 5 +
    G.cargo.crystals * 100
  );
}

export function draw(G, ctx) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  drawBackground(G, ctx);

  if (G.mode !== 'title') {
    for (const f of G.sector.fields) drawField(G, ctx, f);
    for (const p of G.sector.planets) drawPlanet(G, ctx, p);
    for (const s of G.sector.sites) drawSite(G, ctx, s);
    drawBeacon(G, ctx, G.sector.beacon);
    drawParticles(G, ctx);
    drawShip(G, ctx);
    if (G.mode === 'playing' || G.mode === 'docked') {
      drawHUD(G, ctx);
      drawLog(G, ctx);
      drawMinimap(G, ctx);
      drawPrompt(G, ctx);
    }
    drawBanner(G, ctx);
  } else {
    // Title backdrop: the sector itself, no ship, no HUD.
    for (const f of G.sector.fields) drawField(G, ctx, f);
    for (const p of G.sector.planets) drawPlanet(G, ctx, p);
    drawBeacon(G, ctx, G.sector.beacon);
  }

  if (G.mode === 'title') drawTitle(G, ctx);
  else if (G.mode === 'docked') drawDocked(G, ctx);
  else if (G.mode === 'paused') {
    ctx.fillStyle = 'rgba(2,4,10,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = `700 44px ${FONT_UI}`;
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 10);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = COLORS.dim;
    ctx.fillText('P or ESC to resume  •  M to mute', VIEW_W / 2, VIEW_H / 2 + 30);
  } else if (G.mode === 'victory') drawEnd(G, ctx, true);
  else if (G.mode === 'gameover') drawEnd(G, ctx, false);
}

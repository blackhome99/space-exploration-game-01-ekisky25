// Sector generation. One job: build the Vela Reach from a seed.
//
// Bodies: the home station BEACON, nine planets, six derelict sites and
// three asteroid fields. Planets are always drawn; derelict sites stay
// hidden until the ship comes close or a survey beacon reveals them.

import { CONFIG, PLANETS, SITES, ROCK_FIELDS } from './config.js';
import { makeRng, hashString } from './random.js';

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function spreadPositions(rng, count, w, h, margin, minGap) {
  const pts = [];
  let guard = 0;
  while (pts.length < count && guard < 4000) {
    guard++;
    const x = rng.range(margin, w - margin);
    const y = rng.range(margin, h - margin);
    if (pts.every((p) => dist(p.x, p.y, x, y) > minGap)) pts.push({ x, y });
  }
  // Fall back to a grid if the random scatter stalls.
  while (pts.length < count) {
    const i = pts.length;
    pts.push({
      x: margin + ((i * 997) % (w - margin * 2)),
      y: margin + ((i * 613) % (h - margin * 2)),
    });
  }
  return pts;
}

export function createSector(seed) {
  const rng = makeRng(seed);
  const { worldWidth: W, worldHeight: H } = CONFIG;

  const beacon = {
    id: 'beacon',
    name: 'BEACON',
    kind: 'Station',
    x: W * 0.5,
    y: H * 0.5,
    radius: 64,
    color: '#ffd76a',
    disc: 'Home station. Dock to sell, refuel and deliver the charter.',
    discovered: true,
    scanned: true,
  };

  const planetSpots = spreadPositions(rng, PLANETS.length, W, H, 420, 620);
  const planets = PLANETS.map((p, i) => ({
    id: `planet-${i}`,
    name: p.name,
    kind: p.kind,
    resource: p.resource,
    stock: p.stock,
    stockMax: p.stock,
    x: planetSpots[i].x,
    y: planetSpots[i].y,
    radius: p.kind === 'Gas Giant' ? 150 : rng.range(72, 108),
    color: p.color,
    atmo: p.atmo,
    disc: p.disc,
    detailSeed: hashString(p.name),
    discovered: true, // planets are big: you can see them from afar
    scanned: false,
  }));

  const siteSpots = spreadPositions(rng, SITES.length, W, H, 420, 560);
  const sites = SITES.map((s, i) => ({
    id: `site-${i}`,
    name: s.name,
    kind: s.kind,
    bonus: s.bonus,
    amount: s.amount,
    x: siteSpots[i].x,
    y: siteSpots[i].y,
    radius: 26,
    color: '#ffd76a',
    disc: s.disc,
    claimed: false,
    discovered: false, // hidden until close or revealed
    scanned: false,
  }));

  const fields = ROCK_FIELDS.map((f, i) => {
    const cx = rng.range(500, W - 500);
    const cy = rng.range(500, H - 500);
    const rocks = [];
    const n = 16;
    for (let j = 0; j < n; j++) {
      rocks.push({
        x: cx + rng.range(-260, 260),
        y: cy + rng.range(-260, 260),
        r: rng.range(10, 30),
        rot: rng.range(0, Math.PI * 2),
        spin: rng.range(-0.25, 0.25),
        verts: Array.from({ length: 7 }, () => rng.range(0.7, 1.15)),
      });
    }
    return {
      id: `field-${i}`,
      name: f.name,
      kind: 'Asteroids',
      x: cx,
      y: cy,
      radius: 300,
      rocks,
      crystalRock: f.crystal ? 0 : -1, // rock 0 of Shard Belt hides a crystal
      crystalTaken: false,
      alloysLeft: 2,
      discovered: true,
      scanned: false,
      disc: f.crystal
        ? 'A glittering shard field. Something bright is lodged in the biggest rock.'
        : 'A gravel field. Mineable alloys, and a good way to dent your hull.',
    };
  });

  return { seed, beacon, planets, sites, fields, width: W, height: H };
}

export function allBodies(sector) {
  return [sector.beacon, ...sector.planets, ...sector.sites];
}

// Reveal hidden sites near the ship (sensor sweep).
export function revealNearby(sector, x, y) {
  for (const s of sector.sites) {
    if (!s.discovered && dist(x, y, s.x, s.y) < CONFIG.siteRevealRange) {
      s.discovered = true;
      return s;
    }
  }
  return null;
}

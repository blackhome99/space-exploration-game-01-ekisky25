// Screenshot staging. One job: set up a deterministic scene per shot.
//
// The game reads ?shot=<name>&seed=<n>. Each shot arranges the ship,
// the log and the HUD so the frame shows the game at its best. Nothing
// here runs during normal play.

import { CONFIG } from './config.js';
import { addLog, showBanner } from './scan.js';

function fillLog(G, entries) {
  // entries: latest first.
  G.log = entries.map(([sol, text, kind]) => ({ sol, text, kind }));
}

export function stageShot(G, name) {
  G.shot = name;
  const sector = G.sector;
  const byName = (list, n) => list.find((b) => b.name === n);
  const kessho = byName(sector.planets, 'Kessho');
  const vela = byName(sector.planets, 'Vela Prime');
  const relay = byName(sector.sites, 'Ancient Relay');
  const beacon = sector.beacon;

  if (name === 'start') {
    G.mode = 'title';
    // Frame the station with the nearest planet beside it.
    let nearest = sector.planets[0];
    let best = Infinity;
    for (const p of sector.planets) {
      const d = Math.hypot(p.x - beacon.x, p.y - beacon.y);
      if (d < best) {
        best = d;
        nearest = p;
      }
    }
    G.camera.x = (beacon.x + nearest.x) / 2;
    G.camera.y = (beacon.y + nearest.y) / 2;
    return;
  }

  if (name === 'play') {
    G.mode = 'playing';
    // Park the Kestrel off Kessho's shoulder, mid-charter.
    G.ship.x = kessho.x - 220;
    G.ship.y = kessho.y + 80;
    G.ship.angle = -0.5;
    G.ship.vx = 26;
    G.ship.vy = -8;
    G.ship.fuel = 72;
    G.ship.hull = 88;
    // Frame the ship with the planet beside it.
    G.camera.x = G.ship.x + 120;
    G.camera.y = G.ship.y - 40;
    G.cargo = { alloys: 6, crystals: 1, data: 4 };
    G.credits = 120;
    G.sol = 4.2;
    G.time = 252;
    kessho.scanned = true;
    vela.scanned = true;
    relay.discovered = true;
    // Frame dressing (staging only — normal play is untouched): pull two
    // revealed contacts into the empty upper-left of the cover frame so the
    // sector reads as a place, not a void. Both sit outside scan range of
    // the ship (gaps ~300 vs Kessho's ~155), so the harvest prompt still
    // points at Kessho. The log already says the survey beacon was lit.
    const probe = byName(sector.sites, 'Lost Probe');
    probe.x = G.camera.x - 390;
    probe.y = G.camera.y - 150;
    probe.discovered = true;
    const beaconSite = byName(sector.sites, 'Survey Beacon');
    beaconSite.x = G.camera.x - 220;
    beaconSite.y = G.camera.y - 270;
    beaconSite.discovered = true;
    // The 1 crystal in cargo is the Shard Belt's (mined S4.1 per the log),
    // NOT Kessho's — Kessho's single crystal is still in the rock, which is
    // why the label reads ×1 and the prompt offers the harvest. Mark the
    // belt crystal taken so the staged state matches the log.
    const belt = sector.fields.find((f) => f.name === 'Shard Belt');
    if (belt) belt.crystalTaken = true;
    G.navTarget = { x: vela.x, y: vela.y };
    fillLog(G, [
      [4.2, 'Scanned Kessho: singing crystal spires. One loose xenocrystal.', 'scan'],
      [4.1, 'Mined the Shard Belt: a xenocrystal, raw and humming.', 'discovery'],
      [3.9, 'Salvaged Long Haul: +8 Alloys.', 'discovery'],
      [3.7, 'Scanned Vela Prime: terraced farms under a green sky.', 'scan'],
      [3.4, 'Sold cargo for 60 credits.', 'harvest'],
      [3.1, 'Refuelled to full. Dock time costs half a sol.', 'info'],
      [2.8, 'Survey beacon lit: 2 sites revealed nearby.', 'discovery'],
      [2.5, 'Undocked. The Reach is waiting.', 'info'],
    ]);
    return;
  }

  if (name === 'scan') {
    G.mode = 'playing';
    // The moment a xenocrystal is secured at the Ancient Relay.
    G.ship.x = relay.x - 170;
    G.ship.y = relay.y + 90;
    G.ship.angle = -0.9;
    G.ship.fuel = 54;
    G.ship.hull = 91;
    // Frame the ship with the relay beside it.
    G.camera.x = G.ship.x + 100;
    G.camera.y = G.ship.y - 30;
    G.cargo = { alloys: 9, crystals: 2, data: 6 };
    G.credits = 180;
    G.sol = 6.8;
    G.time = 408;
    relay.discovered = true;
    relay.scanned = true;
    relay.claimed = true;
    kessho.scanned = true;
    G.scanPulse = { x: relay.x, y: relay.y, r: relay.radius + 90, base: relay.radius, max: relay.radius + 260 };
    showBanner(G, 'XENOCRYSTAL SECURED', `2 of ${CONFIG.crystalsNeeded} for the charter`);
    fillLog(G, [
      [6.8, 'Salvaged Ancient Relay: +1 Xenocrystal.', 'discovery'],
      [6.8, 'Scanned Ancient Relay: a pre-human relay, still humming.', 'scan'],
      [6.5, 'Harvested Sable: +1 Alloys.', 'harvest'],
      [6.2, 'Mined the Shard Belt: +2 Alloys.', 'harvest'],
      [5.9, 'Scanned Halcyon: storm bands hide a calm eye.', 'scan'],
      [5.6, 'Skimmed Halcyon: +25 Fuel.', 'harvest'],
      [5.3, 'Sold cargo for 90 credits.', 'harvest'],
      [5.0, 'Refuelled to full. Dock time costs half a sol.', 'info'],
    ]);
    return;
  }

  if (name === 'end') {
    G.mode = 'victory';
    G.sol = 8.4;
    G.time = 504;
    G.credits = 340;
    G.cargo = { alloys: 2, crystals: 3, data: 1 };
    G.stats = { discoveries: 7, scanned: 9, harvested: 18, earned: 210 };
    G.ship.x = beacon.x + 150;
    G.ship.y = beacon.y + 60;
    G.camera.x = beacon.x + 100;
    G.camera.y = beacon.y;
    return;
  }

  // Unknown shot: just play.
  G.mode = 'playing';
}

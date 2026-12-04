// Interaction: scan, harvest, dock, distress and the ship's log.
// One job: everything the pilot does to a body, and what it costs.

import { CONFIG, RESOURCE_LABEL } from './config.js';
import { dist, revealNearby } from './world.js';

export function addLog(G, text, kind = 'info') {
  G.log.unshift({ sol: G.sol, text, kind });
  if (G.log.length > 40) G.log.length = 40;
}

export function showBanner(G, text, sub = '') {
  G.banner = { text, sub, until: G.time + 3.2 };
}

// The nearest body the pilot may act on. Hidden sites do not count.
export function findInteractable(G) {
  const { sector, ship } = G;
  let best = null;
  let bestGap = Infinity;
  const consider = (body) => {
    if (body.kind === 'Relic' || body.kind === 'Derelict' || body.kind === 'Beacon') {
      // sites (Relic/Derelict/Beacon-site) must be discovered first
      if (body.id.startsWith('site-') && !body.discovered) return;
    }
    const gap = dist(ship.x, ship.y, body.x, body.y) - body.radius;
    if (gap < bestGap) {
      bestGap = gap;
      best = body;
    }
  };
  consider(sector.beacon);
  for (const p of sector.planets) consider(p);
  for (const s of sector.sites) consider(s);
  for (const f of sector.fields) consider(f);
  return { body: best, gap: bestGap };
}

function cargoUsed(G) {
  return G.cargo.alloys + G.cargo.crystals + G.cargo.data;
}

function giveResource(G, resource, amount) {
  if (resource === 'fuel') {
    G.ship.fuel = Math.min(CONFIG.fuelMax, G.ship.fuel + amount);
    return;
  }
  if (resource === 'credits') {
    G.credits += amount;
    return;
  }
  const key = resource === 'crystal' ? 'crystals' : resource === 'alloys' ? 'alloys' : 'data';
  const room = CONFIG.cargoMax - cargoUsed(G);
  const got = Math.max(0, Math.min(amount, room));
  G.cargo[key] += got;
  if (got < amount) addLog(G, `Cargo full — left ${amount - got} behind.`, 'warn');
}

function scanBody(G, body) {
  body.scanned = true;
  G.stats.scanned++;
  addLog(G, `Scanned ${body.name}: ${body.disc}`, 'scan');
  if (body.kind !== 'Station' && body.kind !== 'Asteroids') {
    giveResource(G, 'data', 1);
  }
  if (body.kind === 'Relic' || body.kind === 'Derelict' || body.kind === 'Beacon') {
    claimSite(G, body);
  }
}

function claimSite(G, site) {
  if (site.claimed) return;
  site.claimed = true;
  G.stats.discoveries++;
  if (site.bonus === 'reveal') {
    let n = 0;
    for (const s of G.sector.sites) {
      if (!s.discovered && dist(site.x, site.y, s.x, s.y) < 1400) {
        s.discovered = true;
        n++;
      }
    }
    addLog(G, `Survey beacon lit: ${n} site${n === 1 ? '' : 's'} revealed nearby.`, 'discovery');
    showBanner(G, 'SURVEY BEACON', `${n} new contact${n === 1 ? '' : 's'} on the scope`);
    return;
  }
  giveResource(G, site.bonus, site.amount);
  const label = RESOURCE_LABEL[site.bonus] || site.bonus;
  addLog(G, `Salvaged ${site.name}: +${site.amount} ${label}.`, 'discovery');
  if (site.bonus === 'crystal') {
    showBanner(G, 'XENOCRYSTAL SECURED', `${G.cargo.crystals} of ${CONFIG.crystalsNeeded} for the charter`);
  } else {
    showBanner(G, 'DISCOVERY', site.name);
  }
}

// A single press of E. Harvesting is a hold — see updateHarvest.
export function tryInteract(G) {
  if (G.mode !== 'playing') return;
  const { body, gap } = findInteractable(G);
  if (!body || gap > CONFIG.scanRange) return;

  if (body.id === 'beacon') {
    dockAtBeacon(G);
    return;
  }
  if (body.kind === 'Asteroids') {
    tryMine(G, body);
    return;
  }
  if (!body.scanned) {
    scanBody(G, body);
    G.audio.blip();
    G.scanPulse = { x: body.x, y: body.y, r: body.radius, max: body.radius + 260 };
    return;
  }
  // Scanned and has stock: harvesting is a hold, started here.
  if (body.stock > 0 && gap <= CONFIG.harvestRange) {
    G.harvest = { body, progress: 0, need: 2.5 };
  } else if (body.stock <= 0) {
    addLog(G, `${body.name} is tapped out.`, 'info');
  }
}

function tryMine(G, field) {
  const { ship } = G;
  // Find the rock under the nose.
  let rock = null;
  let rockIdx = -1;
  for (let i = 0; i < field.rocks.length; i++) {
    const r = field.rocks[i];
    if (dist(ship.x, ship.y, r.x, r.y) < r.r + 46) {
      rock = r;
      rockIdx = i;
      break;
    }
  }
  if (!rock) {
    addLog(G, 'No rock in reach. Ease closer to a rock to mine.', 'info');
    return;
  }
  if (field.crystalRock === rockIdx && !field.crystalTaken) {
    field.crystalTaken = true;
    giveResource(G, 'crystal', 1);
    G.stats.discoveries++;
    addLog(G, 'Mined the Shard Belt: a xenocrystal, raw and humming.', 'discovery');
    showBanner(G, 'XENOCRYSTAL SECURED', `${G.cargo.crystals} of ${CONFIG.crystalsNeeded} for the charter`);
    G.audio.chime();
    return;
  }
  if (field.alloysLeft > 0) {
    field.alloysLeft--;
    giveResource(G, 'alloys', 2);
    G.stats.harvested += 2;
    addLog(G, `Mined ${field.name}: +2 Alloys.`, 'harvest');
    G.audio.tick();
  } else {
    addLog(G, `${field.name} is picked clean.`, 'info');
  }
}

// Hold-to-harvest progress while E is held near a scanned body.
export function updateHarvest(G, dt, holding) {
  if (!G.harvest) return;
  const { body } = G.harvest;
  const gap = dist(G.ship.x, G.ship.y, body.x, body.y) - body.radius;
  if (!holding || gap > CONFIG.harvestRange || body.stock <= 0) {
    G.harvest = null;
    return;
  }
  G.harvest.progress += dt;
  if (G.harvest.progress >= G.harvest.need) {
    const resource = body.resource;
    body.stock--;
    G.stats.harvested++;
    if (resource === 'fuel') {
      G.ship.fuel = Math.min(CONFIG.fuelMax, G.ship.fuel + 25);
      addLog(G, `Skimmed ${body.name}: +25 Fuel.`, 'harvest');
    } else {
      giveResource(G, resource, 1);
      addLog(G, `Harvested ${body.name}: +1 ${RESOURCE_LABEL[resource]}.`, 'harvest');
    }
    G.audio.tick();
    if (resource === 'crystal') {
      G.stats.discoveries++;
      showBanner(G, 'XENOCRYSTAL SECURED', `${G.cargo.crystals} of ${CONFIG.crystalsNeeded} for the charter`);
      G.audio.chime();
    }
    G.harvest = null;
  }
}

function dockAtBeacon(G) {
  G.mode = 'docked';
  G.ship.vx = 0;
  G.ship.vy = 0;
  G.audio.clunk();
  if (G.cargo.crystals >= CONFIG.crystalsNeeded) {
    addLog(G, 'Charter cargo delivered to BEACON. Contract complete.', 'discovery');
    G.mode = 'victory';
    G.audio.fanfare();
    return;
  }
  addLog(G, 'Docked at BEACON. Sell, refuel, repair — then back out.', 'info');
}

export function dockAction(G, action) {
  if (G.mode !== 'docked') return;
  if (action === 'refuel') {
    if (G.ship.fuel >= CONFIG.fuelMax) {
      addLog(G, 'Tanks already full.', 'info');
      return;
    }
    G.ship.fuel = CONFIG.fuelMax;
    G.sol += CONFIG.refuelSolCost;
    addLog(G, 'Refuelled to full. Dock time costs half a sol.', 'info');
    G.audio.clunk();
  } else if (action === 'repair') {
    if (G.ship.hull >= CONFIG.hullMax) {
      addLog(G, 'Hull already sound.', 'info');
      return;
    }
    if (G.credits < CONFIG.repairCost) {
      addLog(G, `Repair needs ${CONFIG.repairCost} credits.`, 'warn');
      return;
    }
    G.credits -= CONFIG.repairCost;
    G.ship.hull = Math.min(CONFIG.hullMax, G.ship.hull + CONFIG.repairAmount);
    G.sol += CONFIG.repairSolCost;
    addLog(G, `Hull patched (+${CONFIG.repairAmount}).`, 'info');
    G.audio.clunk();
  } else if (action === 'sell') {
    const value = G.cargo.alloys * CONFIG.alloyPrice + G.cargo.data * CONFIG.dataPrice;
    if (value <= 0) {
      addLog(G, 'Nothing to sell. Alloys and data are what BEACON buys.', 'info');
      return;
    }
    G.credits += value;
    G.stats.earned += value;
    addLog(G, `Sold cargo for ${value} credits.`, 'harvest');
    G.cargo.alloys = 0;
    G.cargo.data = 0;
    G.audio.tick();
  } else if (action === 'undock') {
    G.mode = 'playing';
    addLog(G, 'Undocked. The Reach is waiting.', 'info');
  }
}

export function sendDistress(G) {
  if (G.mode !== 'playing' || G.ship.fuel > 0) return;
  towToBeacon(G, 'Distress beacon answered. Towed to BEACON.');
}

export function towToBeacon(G, why) {
  G.credits = Math.max(0, G.credits - CONFIG.towCost);
  G.sol += CONFIG.towSolCost;
  G.ship.x = G.sector.beacon.x + 140;
  G.ship.y = G.sector.beacon.y + 40;
  G.ship.vx = 0;
  G.ship.vy = 0;
  G.ship.fuel = 25;
  G.ship.hull = Math.max(G.ship.hull, 40);
  G.navTarget = null;
  G.harvest = null;
  addLog(G, `${why} (-${CONFIG.towCost} credits, +1 sol).`, 'warn');
  G.audio.alarm();
}

// Win / lose, checked every frame while playing.
export function checkEnd(G) {
  if (G.mode !== 'playing' && G.mode !== 'docked') return;
  if (G.sol >= CONFIG.solLimit) {
    G.mode = 'gameover';
    G.gameOverReason = 'The charter deadline passed on Sol 12. BEACON gave the contract to another crew.';
    addLog(G, 'Charter failed: deadline passed.', 'warn');
    G.audio.alarm();
  }
}

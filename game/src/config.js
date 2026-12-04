// STARLIGHT SALVAGE — tuning, fiction and tables.
// One job: every number and name the game uses lives here.

export const CONFIG = {
  // World
  worldWidth: 6000,
  worldHeight: 4000,
  // Time: one sol is 60 real seconds; the charter deadline is Sol 12.
  solSeconds: 60,
  solLimit: 12,
  // Ship
  thrustAccel: 150,
  boostMult: 2.0,
  turnRate: 3.4,
  brakeAccel: 220,
  drag: 0.045,
  maxSpeed: 420,
  fuelMax: 100,
  hullMax: 100,
  cargoMax: 40,
  fuelThrustPerSec: 2.2,
  fuelBoostPerSec: 6.5,
  fuelBrakePerSec: 1.2,
  // Interaction
  scanRange: 280,
  harvestRange: 210,
  dockRange: 200,
  sensorRange: 950,
  siteRevealRange: 650,
  // Economy
  alloyPrice: 10,
  dataPrice: 5,
  crystalPrice: 60,
  towCost: 50,
  repairCost: 20,
  repairAmount: 50,
  refuelSolCost: 0.5,
  repairSolCost: 0.25,
  towSolCost: 1.0,
  // Charter
  crystalsNeeded: 3,
};

// Canvas (the game renders at this size and scales to the window).
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const COLORS = {
  spaceTop: '#070d1f',
  spaceBottom: '#02040a',
  panel: 'rgba(8, 18, 38, 0.82)',
  panelEdge: '#2a4a6b',
  text: '#d9ecff',
  dim: '#8fb0cc',
  cyan: '#7fe7ff',
  amber: '#ffb454',
  gold: '#ffd76a',
  green: '#7dffa8',
  red: '#ff6b6b',
  violet: '#c9a7ff',
};

export const PLANETS = [
  { name: 'Vela Prime', kind: 'Terran',    resource: 'alloys',  stock: 4, color: '#5fae6e', atmo: '#9fe8b0', disc: 'Terraced farms under a green sky. The colony is quiet, but the silos are full.' },
  { name: 'Kessho',     kind: 'Crystal',   resource: 'crystal', stock: 1, color: '#b78cff', atmo: '#d9bfff', disc: 'Singing crystal spires. One loose xenocrystal glints in the scree.' },
  { name: 'Tarn',       kind: 'Desert',    resource: 'alloys',  stock: 3, color: '#d9a45b', atmo: '#f2cf9a', disc: 'Buried colony domes, sand-scoured. Ore veins run under the dunes.' },
  { name: 'Ivo',        kind: 'Ice',       resource: 'data',    stock: 4, color: '#a8d8f0', atmo: '#dff2ff', disc: 'A frozen ocean. Something moves beneath the ice — log it.' },
  { name: 'Sable',      kind: 'Volcanic',  resource: 'alloys',  stock: 5, color: '#e2603a', atmo: '#ff9a6b', disc: 'Lava tubes lined with raw ore. Hot work, rich rock.' },
  { name: 'Merrow',     kind: 'Ocean',     resource: 'data',    stock: 3, color: '#3a8fd9', atmo: '#7fc4f2', disc: 'Bioluminescent tides. The water sings back to the scanner.' },
  { name: 'Cinder',     kind: 'Barren',    resource: 'alloys',  stock: 2, color: '#8a8f98', atmo: '#c3c8d1', disc: 'Impact glass fields, sharp as knives. A prospector\'s graveyard.' },
  { name: 'Halcyon',    kind: 'Gas Giant', resource: 'fuel',    stock: 1, color: '#e8c87a', atmo: '#f7e3a1', disc: 'Storm bands hide a calm eye. Skim the upper clouds for hydrogen.' },
  { name: 'Nadir',      kind: 'Jungle',    resource: 'data',    stock: 5, color: '#3f9e5f', atmo: '#7fd6a0', disc: 'Canopy cities, abandoned but warm. Their archives are intact.' },
];

export const SITES = [
  { name: 'Ancient Relay',  kind: 'Relic',     bonus: 'crystal', amount: 1,  disc: 'A pre-human relay, still humming. A xenocrystal sits in its cradle.' },
  { name: 'Long Haul',      kind: 'Derelict',  bonus: 'alloys',  amount: 8,  disc: 'Derelict freighter "Long Haul". Her hold is full of plating.' },
  { name: 'Lost Probe',     kind: 'Derelict',  bonus: 'data',    amount: 6,  disc: 'A lost survey probe. Its memory core is intact.' },
  { name: 'Pickaxe Rig',    kind: 'Derelict',  bonus: 'fuel',    amount: 10, disc: 'Mining rig "Pickaxe". Emergency fuel cells, still charged.' },
  { name: 'Escape Pod',     kind: 'Derelict',  bonus: 'credits', amount: 40, disc: 'An escape pod, one survivor. Rescue reward banked.' },
  { name: 'Survey Beacon',  kind: 'Beacon',    bonus: 'reveal',  amount: 0,  disc: 'A survey beacon. It lights up every site in range.' },
];

export const ROCK_FIELDS = [
  { name: 'Shard Belt',  crystal: true },
  { name: 'Gravel Field', crystal: false },
  { name: 'Rubble Run',  crystal: false },
];

export const RESOURCE_LABEL = {
  alloys: 'Alloys',
  crystal: 'Xenocrystal',
  data: 'Data',
  fuel: 'Fuel',
  credits: 'Credits',
};

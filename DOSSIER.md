# STARLIGHT SALVAGE — Dossier

**Competition:** best-space-exploration-game-20261204-1200 — "Make the best space exploration game" ($175, 50 paid places)
**Entry:** v1 (build only — not yet submitted)
**Repo:** blackhome99/space-exploration-game-01-ekisky25 (to be created after the competition opened)

## The game

You are the pilot of the salvage tug **Kestrel**, chartered to survey the
uncharted **Vela Reach** sector. The charter: **deliver 3 xenocrystals to
station BEACON before Sol 12**. The sector holds 9 planets, 6 derelict
sites and 3 asteroid fields, all generated from a seed.

- **Fly:** Newtonian thrust (WASD / arrows), drift you can see, boost on
  Shift, brake on S / Space, or click anywhere to set a course and let the
  autopilot steer.
- **Fuel is life:** every burn spends fuel. Run dry far from BEACON and you
  send a distress beacon (towed home for 50 credits and a whole sol).
- **Scan (E):** reveal a body's resource and its discovery, and log it.
  Derelict sites stay hidden until your sensors sweep them or a survey
  beacon lights them up.
- **Harvest (hold E):** take alloys, data, fuel or a xenocrystal from a
  scanned body. The three xenocrystals live in three different kinds of
  places — a crystal planet, an ancient relay, a shard belt — so the
  charter forces you to explore.
- **Dock (E at BEACON):** sell alloys and data, refuel (free, costs half
  a sol), repair the hull (20 credits), and deliver the charter.
- **Time:** one sol is 60 real seconds. Refuelling, repairs and tows all
  cost sols, so every route is a decision between fuel, time and cargo.

## How it meets the judge's criteria

1. **Complete, shown in the screenshots:** ship on a star map, nine
   planets and six sites worth reaching, a resource figure (fuel / hull /
   cargo / credits) and a ship's log — all four are in the cover frame.
2. **Fun and depth:** fuel and the Sol-12 deadline make a route a
   decision; discoveries (survey beacon, relic, fuel scoop) change the
   next move; the map rewards going further out.
3. **Feel and polish:** visible thrust and drift, exhaust trail, scan
   pulse that answers, discovery banner that lands, hull damage and tow.
4. **Look and originality:** original names, fiction and art (no
   commercial game copied); planets read as places in one frame; the
   Kestrel has its own silhouette; the interface fits the fiction.
5. **Structure:** the source is split into files with one clear job each
   (config, random, world, ship, scan, input, audio, render, shots,
   main), named for what they do. No libraries are vendored.

## Files

| Path | Job |
| --- | --- |
| `main.ts` | Hand-in program: copies game/ + screenshots/ to /output, writes dossier.json via buildDossier |
| `vendor/makefun-game.ts` | Kit's dossier library, copied unchanged |
| `game/index.html` | Page shell, loads the game |
| `game/style.css` | Page chrome (letterboxed canvas) |
| `game/src/config.js` | Tuning, fiction, planet/site tables |
| `game/src/random.js` | Seeded RNG (mulberry32) |
| `game/src/world.js` | Sector generation (planets, sites, asteroid fields) |
| `game/src/ship.js` | Ship state and Newtonian flight |
| `game/src/scan.js` | Scan / harvest / dock / distress / log |
| `game/src/input.js` | Keyboard, mouse, click-to-fly autopilot |
| `game/src/audio.js` | Synthesized blips (no audio files) |
| `game/src/render.js` | Camera, world, HUD, log, minimap, screens |
| `game/src/shots.js` | Deterministic screenshot staging (?shot=) |
| `game/src/main.js` | Bootstrap, state, main loop |
| `screenshots/` | 4 real renders of the game's own code (see below) |

## Screenshots

All four are real renders of the game's own code in headless Chromium
(1280x720), staged deterministically with `?shot=<name>&seed=1`:

1. `1-play.jpg` (cover) — mid-charter flight off Kessho: ship, planet,
   two revealed contacts staged into the frame (Lost Probe derelict,
   Survey Beacon pylon), HUD, log, minimap, harvest prompt. The staging
   in `game/src/shots.js` places the two sites for the cover only;
   normal play is untouched. The log is state-coherent: the 1 crystal
   in cargo is the Shard Belt's (mined S4.1, belt marked taken), while
   Kessho's single crystal is still in the rock — hence the label
   "KESSHO — Xenocrystal ×1" and the "[E] HOLD TO HARVEST KESSHO"
   prompt.
2. `2-start.jpg` — title screen over the sector.
3. `3-scan.jpg` — the moment a xenocrystal is secured at the Ancient
   Relay: scan pulse, discovery banner, log.
4. `4-victory.jpg` — charter complete, with final stats.

## Verification (local, this session)

- Headless Chromium: no console errors; all four shots render.
- `main.ts` run twice into clean output dirs: byte-identical output,
  dossier.json written by buildDossier (gate caps applied).
- No network references: every script, style and asset is a file under
  game/; no libraries vendored; no `eval` / `Function` / service worker.
- Screenshots are JPEG, 1280x720, each under 256 KiB.
- Rounds: 0 judged at build time (round 1 cutoff 5 Dec 13:00 WIB), so no
  judged entries existed to study — the game was built from the
  requirements and the judge's criteria alone.

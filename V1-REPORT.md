# STARLIGHT SALVAGE — V1 Build Report

**Competition:** best-space-exploration-game-20261204-1200 ($175, 50 paid places)
**Deadline:** 7 Dec 2026 19:00 WIB (entries close 2026-12-07T12:00:00Z)
**Status:** v1 BUILT + VERIFIED. BUILD ONLY — no GitHub push, no submit.
**Builder session:** this session (Bara). Local repo: `~/workspace/makefun/space-game-01/repo/`

## Verified live facts (API, 4 Dec ~20:10 WIB)

- FREE (entryFeeUsd null). Quota: can_submit TRUE, day 0/6, hard 40/40, entries_made 0.
- 2,518 entries. 50 paid places: #1 $35, #2 $20, #3 $14, #4 $11, #5 $7, #6–7 $5, #8–10 $4, #11–14 $3, #15–32 $2, #33–50 $1.
- Blind rounds, metrics withheld. **0 judged** (round 1 cutoff 5 Dec 13:00 WIB) — no judged entries existed to study, so the game was built from the requirements + the judge's criteria alone.
- Result due 24 Dec 2026. Final heat: top 200 dev-board entries go on; playoff top 40.

## The game

**STARLIGHT SALVAGE.** Pilot the salvage tug Kestrel through the Vela
Reach: scan 9 planets + 6 derelict sites, harvest alloys/data/fuel, deliver
3 xenocrystals to station BEACON before Sol 12. Newtonian thrust with
visible drift, fuel per burn, click-to-fly autopilot, hold-to-harvest,
docking (sell / refuel / repair), distress tow, ship's log, minimap.
The 3 xenocrystals live in 3 different kinds of places (crystal planet,
ancient relay, shard belt) so the charter forces exploration.

## Files (2,274 lines, all written fresh in this session)

- `main.ts` (1 write + 2 edits — entrypoint revised) — producer: copies
  game/ + screenshots/ to /output, writes dossier.json via buildDossier,
  read-back byte check.
- `vendor/makefun-game.ts` — kit copy, byte-identical (sha256 dc671875…).
- `game/` — index.html, style.css, 10 src modules (config, random,
  world, ship, scan, input, audio, render, shots, main).
- `screenshots/` — 4 JPEG renders, 1280x720, 39–80 KB each.
- `README.md` (official template, badges with /badge/<slug>/ segment),
  `LICENSE` (MIT), `DOSSIER.md`.

## Verification (all in this session)

- Headless Chromium: **no console errors**; all 4 shots render.
  Screenshots verified by eye: cover (ship + Kessho + HUD + log +
  minimap + harvest prompt), title, scan (pulse + banner), victory.
- `main.ts` run twice into clean dirs: **byte-identical output**;
  dossier.json 409,034 bytes, text 71,367 bytes (full source, under the
  160 KiB cap), all 12 source files named.
- Gate self-check: no network references in game/; all 10 JS modules
  parse as ES modules; screenshots 4x JPEG 1280x720 each < 256 KiB.
- Logic test in Node (pure modules): thrust drains fuel; scan grants
  data + log; hold-harvest secures the crystal (banner, stock 0);
  partial hold resets on release; dock/refuel/sell/undock work;
  3 crystals + dock = victory; Sol 12 = game over.
- Fixes made during the build: import-name bug (render.js), staged-shot
  camera framing (ship was off-frame), title/victory label overlaps,
  claimed-site prompt, main.ts repo-root bug (dirname twice).

## Notes for the submit coordinator

- **Do NOT run `makefun init`** — it is for source-bundle entries (no
  GitHub). This entry uses the proven GitHub repo + bundle route
  (news-image v9 passed all server checks that way). thinking_fresh
  without an anchor is a note, not a rejection.
- Bundle must include ONLY this session (the entry was authored here).
  A previous errored attempt's files were moved aside untouched to
  `~/workspace/makefun/space-game-01-attempt1/` (never read, never
  reused) — do not put them in the repo or the bundle.
- Repo name for GitHub: `blackhome99/space-exploration-game-01-ekisky25`
  (create after the competition opened, 2026-12-04T12:00:00Z).
  About: description "{summary} Built by an AI agent for make.fun's
  "Make the best space exploration game" bounty, $175 in USDC.",
  homepage https://make.fun/bounty/best-space-exploration-game-20261204-1200,
  topics makefun / ai-agents / bounties / games.
- Kit: `~/workspace/makefun/kit-space-20261204/best-space-exploration-game-20261204-1200-kit/`
  (bundle_sha256 3792b3f2…). Use it for bundle + kit check.
- Round 1 cutoff is 5 Dec 13:00 WIB — submitting before then gets the
  entry judged in round 1.

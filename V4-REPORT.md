# STARLIGHT SALVAGE — V4 Fix Report

**Competition:** best-space-exploration-game-20261204-1200 ($175, 50 paid places)
**Deadline:** 7 Dec 2026 19:00 WIB (entries close 2026-12-07T12:00:00Z)
**Status:** v4 FIX DONE + VERIFIED. BUILD ONLY — no GitHub push, no submit.
**Fix session:** this session (Bara). Local repo: `~/workspace/makefun/space-game-01/repo/`
**Parent:** v3 commit `d347fe6f6ba913764a9840eb4ea948f4315f46bf`.

## The weakness (chosen by me, verified against the code — not a guess)

`1-play.jpg` (v3) had a **log-vs-state contradiction** in the cover frame:

- The log said `[4.1] Harvested Kessho: +1 Xenocrystal.` — Kessho's crystal
  already in cargo (1/3 XENO).
- But the prompt still read `[E] HOLD TO HARVEST KESSHO` and the planet
  label read `KESSHO — Xenocrystal ×1`, both claiming the crystal was
  still there.
- Worse, the order was mechanically impossible: the harvest (S4.1) came
  *before* the scan (S4.2), but the game only lets you harvest a body
  after scanning it (`tryInteract` scans first; hold-harvest starts only
  on a scanned body).

Root cause, confirmed in the data (`game/src/config.js:65`): Kessho has
exactly **one** crystal (`resource: 'crystal', stock: 1`). The staged
state never decremented it, so prompt and label were right — the **log
line was wrong**. The 1 crystal in cargo had to come from one of the
other two crystal sources (Ancient Relay, Shard Belt). The relay's
crystal is the scan shot's 2nd crystal (Sol 6.8, cargo 2/3), so the
play shot's 1st crystal (Sol 4.2, cargo 1/3) must be the **Shard
Belt's** — the game's own canonical line for it is in `scan.js:146`:
"Mined the Shard Belt: a xenocrystal, raw and humming."

## The fix (staging only — zero gameplay change)

Targeted edits in `game/src/shots.js`, `play` branch only:

- Log line S4.1 changed from `Harvested Kessho: +1 Xenocrystal.`
  (kind `harvest`) to the canonical **`Mined the Shard Belt: a
  xenocrystal, raw and humming.`** (kind `discovery`).
- The Shard Belt field is now marked `crystalTaken = true` in the same
  staging, so the internal state matches the log (the belt crystal is
  gone; Kessho's is still in the rock). The belt is far off-frame, so
  this changes nothing visible.

The frame is now fully coherent, and the three crystals are accounted
for across the shot timeline: Shard Belt (play, Sol 4.2, 1/3) →
Ancient Relay (scan, Sol 6.8, 2/3) → Kessho (still in the rock, to be
harvested before the victory shot, Sol 8.4, 3/3). The prompt and label
are unchanged — they were already correct.

## What was NOT changed (and why)

- **No gameplay logic, no camera, no planet, no starfield change.**
  The prompt/label logic (`render.js` drawPrompt + planet label) was
  already correct; only the staged log line lied about the state.
- **Other screenshots unchanged** (2-start, 3-scan v2, 4-victory) and
  already verified. The v3 staging (Lost Probe + Survey Beacon in the
  play frame) is intact.

## Verification (all in this session)

- Logic tests in Node (`/tmp/logic-v4.mjs`, real `stageShot` call):
  **16/16 pass** — no log line claims Kessho was harvested; S4.1 is
  the Shard Belt crystal (exact canonical wording, kind `discovery`);
  belt `crystalTaken` is true; Kessho stock is 1 and its label reads
  `KESSHO — Xenocrystal ×1`; cargo crystals is 1; prompt is
  `[E] HOLD TO HARVEST KESSHO`; scan (4.2) comes after the belt
  crystal (4.1); Kessho's crystal still available for the 3rd.
  v3 regression (staging in frame, gaps > scanRange, Kessho nearest
  interactable, gap ~155, margin > 100): all pass. v2 regression
  (`/tmp/logic-v2.mjs`): **13/13 pass**.
- Headless Chromium (headless shell, port 8931): **0 console errors**
  (stderr log has 0 CONSOLE lines); new `1-play.jpg` rendered from
  `?shot=play&seed=1` and read back with my own eyes — log now reads
  "Mined the Shard Belt: a xenocrystal, raw and humming." at S4.1,
  Kessho label ×1, prompt intact, both staged sites still visible
  with gold labels, no overlap with HUD / charter panel / log.
- `main.ts` 2 runs to clean dirs: **byte-identical** (dossier.json
  440,313 bytes — up from v3's 436,107 because the new 1-play.jpg is
  slightly larger). All 4 screenshots present, each < 256 KiB
  (1-play.jpg 90,130 bytes).
- Local screenshot server stopped (port 8931 closed via fuser — the
  v3 `pkill` pattern killed its own shell, avoided here).

## Notes for the submit coordinator

- Only `game/src/shots.js`, `screenshots/1-play.jpg`, `DOSSIER.md` and
  this report changed vs v3. Bundle this fix session together with the
  v1 session (947dbb98), the v2 fix session (3eff7476) and the v3 fix
  session (31006d9f) at submit time.
- Do NOT touch `~/workspace/makefun/space-game-01-attempt1/` (first attempt,
  never read, never reused).
- Round 1 cutoff is 5 Dec 13:00 WIB — submitting before then gets the
  entry judged in round 1.

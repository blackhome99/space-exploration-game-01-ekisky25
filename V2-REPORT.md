# STARLIGHT SALVAGE — V2 Fix Report

**Competition:** best-space-exploration-game-20261204-1200 ($175, 50 paid places)
**Deadline:** 7 Dec 2026 19:00 WIB (entries close 2026-12-07T12:00:00Z)
**Status:** v2 FIX DONE + VERIFIED. BUILD ONLY — no GitHub push, no submit.
**Fix session:** this session (Bara). Local repo: `~/workspace/makefun/space-game-01/repo/`
**Parent:** v1 commit `46250ba3950436f2ecc23e8220be9cb983c25c91`.

## The weakness (chosen by me, verified with my own eyes)

`3-scan.jpg` (v1) showed a contradictory prompt at the bottom:

- Banner: **"XENOCRYSTAL SECURED / 2 of 3 for the charter"**
- Relay in the middle labelled **"SALVAGED"**, log: "Salvaged Ancient Relay: +1 Xenocrystal."
- Bottom prompt: **"TOO FAR TO HARVEST ANCIENT RELAY — CLOSER"**

The prompt told the pilot to get closer to harvest a site that was already
salvaged. That is the screenshot the AI judge reads, so the contradiction
had to go.

## Root cause (found by reading the code, not by guessing)

The game code was **already correct**. `drawPrompt` in `game/src/render.js`
checks `body.claimed` before any harvest text and shows
`"<NAME> — ALREADY SALVAGED"` for a claimed site. The staged `scan` shot
in `game/src/shots.js` sets `relay.claimed = true`. The v1 screenshot file
was **stale** — rendered before the claimed-site prompt fix landed, and the
v1 "re-screenshot" never actually regenerated this frame. So the fix is a
regeneration from the current code, not a code change. No gameplay file was
rewritten; no logic was touched.

## The fix

Regenerated `screenshots/3-scan.jpg` from the current code, headless
Chromium, `?shot=scan&seed=1` (the deterministic staging from DOSSIER.md),
converted PNG → JPEG (quality 88). New file: **84,957 bytes** (v1: 79,691),
1280×720, under the 256 KiB cap. The prompt now reads:

> **"ANCIENT RELAY — ALREADY SALVAGED"**

— consistent with the banner, the SALVAGED label and the log. Nothing else
in the frame changed.

## What was NOT changed (and why)

- **No game code change.** The prompt branch was already right; forcing a
  gratuitous edit would only risk a new bug and add no value.
- **1-play density skipped.** The middle of `1-play.jpg` is sparse, but the
  sector layout (seed 1) puts the nearest other planet ~933 units away —
  framing a second body with Kessho would push Kessho out of frame. A
  starfield change would be global and risky. The shot is clean and
  readable as-is; empty space is normal for a space game.

## Verification (all in this session)

- Fresh headless render of `?shot=scan&seed=1`: prompt
  **"ANCIENT RELAY — ALREADY SALVAGED"**, banner, pulse, HUD, log,
  minimap all present. New `3-scan.jpg` read back and checked by eye.
- Headless Chromium: **0 console errors** (no CONSOLE / uncaught lines).
- `main.ts` run twice into clean dirs: **byte-identical output**
  (dossier.json 416,054 bytes — up from v1's 409,034 because the new
  3-scan.jpg is slightly larger). All 4 screenshots present, each < 256 KiB.
- Logic tests in Node (pure modules, `/tmp/logic-v2.mjs`): **13/13 pass** —
  findInteractable returns the relay; claimed site prompt is ALREADY
  SALVAGED (never TOO FAR); unclaimed unscanned site prompts SCAN;
  tryInteract scans + claims the relay, grants the crystal, shows the
  banner, logs the salvage; after the claim the prompt stays ALREADY
  SALVAGED; Kessho hold-harvest still secures its crystal (stock 0).
- The other three screenshots (1-play, 2-start, 4-victory) are unchanged
  from v1 and were already verified.

## Notes for the submit coordinator

- Only `screenshots/3-scan.jpg` and this report changed vs v1. Bundle this
  fix session together with the v1 session (947dbb98) at submit time.
- Do NOT touch `~/workspace/makefun/space-game-01-attempt1/` (first attempt,
  never read, never reused).
- Round 1 cutoff is 5 Dec 13:00 WIB — submitting before then gets the
  entry judged in round 1.

---
name: feature-demo
description: Record a 1–2 min demo video of a shipped feature on the REAL local app — scripted Playwright run with a visible cursor, sped-up waits, French captions and zooms composed in HyperFrames with the project's own video kit, rendered to MP4. Use when asked for a "demo", "démo", "feature video", "screen recording" or "vidéo de présentation" of something shipped.
---

# /feature-demo

Real app UI, scripted so it can be re-shot. Output lives in the worktree's `demos/<name>/` (globally git-ignored — never commit it).

## Project (first, every time)
`sh ~/.claude/skills/feature-demo/scripts/project.sh` prints the project for this repo, picked from its git remote. Read `projects/<project>.md` in full before anything else: it holds this project's services, account or dataset, sign-in, app URL, audience, look and gotchas, and names its kit (`kits/<kit>/`). Where this file says "the project file", it means that one.

No match (exit 1): stop and tell the user. There is no neutral kit yet; don't borrow another project's look.

`projects/`, `kits/`, `voice/` and `private/` are local and gitignored: they hold client details, demo content, brand assets and voice samples. Never commit them. A fresh clone starts without them.

**New project** = two things:
- `projects/<name>.md`. Frontmatter: `remote:` (regex on the git remote), `path:` (regex on the main checkout's path, for a repo with no remote yet), `kit:`, and optionally `app_url:` (used when neither `APP_URL` nor `.ports` gives one). Body: services, dataset and sign-in, flows, audience, recording the « Avant », look, words to spell for the ear, publishing, gotchas.
- `kits/<name>/`. `composition.html` (start from `templates/composition.html`), `kit.css`, `kit.js` and a `README.md` listing every piece, its class and helper. `kit.js` sets `window.Kit = tl => ({ … })` with the same helper names as the other kits, so compositions read alike: `focus`, `cam`, `wide`, `surface`, `title`, `frameIn`, `cap`, `tape`, `note`, `stats`, `rail`. Add a `flow.example.mjs` with the project's sign-in when it helps.

## Stack (free, nothing installed in the repo)
- Playwright from the repo root `node_modules` (run scripts from the worktree root).
- ffmpeg (brew).
- HyperFrames via `npx -y hyperframes@0.8.140` (Apache-2.0). Telemetry is off. **Never `hyperframes init` inside the repo**: it writes a `CLAUDE.md` and auto-installs skills. Hand-write `index.html` from the kit instead. Snapshot with `--describe false` (else frames go to Gemini when a key is set).

## Steps
1. **Services, account, sample data**: the project file. Done when the app answers on the URL you will record and you are signed in as a clean demo identity.
2. **Explore** the flow first (aria snapshot + screenshot per step) to get stable locators (`getByRole`, `data-testid`).
3. **flow.mjs** in `demos/<name>/`, from the flow templates the project file names, else `templates/flow*.example.mjs` (desktop with a file import, chat agent with `until()`, phone). `setup()` (sign-in, dismiss banners, reset state) is not recorded. In the flow use `ui.click/type/choose/move/pause` and `mark('label', locator?)` at every beat; mark the start and end of each long wait. `config` takes `width`, `height`, `scale`, `locale`, `hide` (selectors) and `ripple` (the click ripple's `r,g,b`).
4. **Record**: `node ~/.claude/skills/feature-demo/scripts/record.mjs demos/<name>/flow.mjs` → `rec/app.mp4` + `rec/marks.json` (+ `last.png`, `setup-failed.png`). The app URL is `APP_URL`, else `APP_PORT` from `.ports`, else the project file's `app_url:`.
5. **Review raw**: contact sheet `ffmpeg -i rec/app.mp4 -vf "select='isnan(prev_selected_t)+gte(t-prev_selected_t\,5)',scale=480:-1,tile=6x6" -frames:v 1 rec/sheet.png` and Read it. Re-shoot if anything off-topic shows (banners, toasts, junk data).
6. **Edit** with `templates/edit.py` (copy it to `demos/<name>/` and set its `CLIPS`). Each clip is a list of segments:
   - `(a, b, speed)` for a stretch of the recording, with `ramp(a, b, N)` around long waits;
   - `(t, 'hold', seconds)` to freeze the frame at `t`.
   It joins each "before" clip to its "after" clip with an `xfade`, and prints every mark's time in the edit. Captions, cues and zooms are placed from those times.
7. **Compose** `index.html` from the kit's `composition.html` and copy the kit's other files next to it. The kit's `README.md` lists every piece, its class and helper; the project file says which look rules apply. A composition contains:
   - an intro card;
   - the app frame (a phone frame for a mobile clip);
   - captions, one at a time;
   - an « Accéléré ×N » badge during sped-up segments;
   - « Avant » / « Maintenant » badges;
   - camera zooms only on a small detail that is unreadable at full frame (see « Zooms » below);
   - the `<audio>` narration track;
   - an outro card.
   Then `npx -y hyperframes@0.8.140 lint demos/<name>` and `snapshot demos/<name> --describe false --at …` and Read the contact sheet. Check stat figures and long titles for overflow on a full-res frame, not only the sheet.
8. **Voice-over** (see below): write `voice.json`, have Arnaud proofread it, generate the lines, then hold frames until every line fits its shot.
9. **Render**: `npx -y hyperframes@0.8.140 render demos/<name> --fps 30 --video-frame-format png -o demos/<name>/out.mp4`. Contact-sheet the output before handing it over, and check that it has an audio stream (`ffprobe`).
10. **Publish**, once Arnaud approved the cut: the project file says where and how, if the project has a place for it.

## Pacing and dynamism (first cut felt slow — apply these)
- **Cut dead time**: in the edit, trim every idle stretch to ≤ 0.4 s around clicks; drop loading/analysis screens that carry no message (keep ≤ 1 s of a spinner, sped up). Target 70–80 s for a two-part demo.
- **Ramp, don't jump**: around each long wait, step the speed ×1 → ×2 (0.5 s src) → ×N → ×2 (0.5 s src) → ×1 instead of a hard cut to ×N.
- **Transitions between parts**: 0.3–0.4 s crossfade in ffmpeg (`xfade=transition=fade:duration=0.35:offset=<t>`), or a quick whip-zoom in the composition.
- **Zooms (Arnaud, 26 Nov 2026): don't overuse them.** When the viewer must follow the big picture (a tap on one side changing something on the other: tiles and a bill, a list and its panel), stay wide so cause and effect are both in frame. Zoom (≤ 1.3×, short, eased) only to focus on a detail that is unreadable at full frame, such as a small figure or a total; at most one or two per chapter. A slow 1.0 → 1.05 drift on static shots is enough to keep it alive.
- **No highlight rings or boxes around elements** (they suggest a meaning they don't have and can linger after the screen changes). The click ripple (see « Cursor ») is the only tap cue.
- **Captions follow the beat**: a caption appears with its action (±0.2 s), never before the viewer can see the thing it describes.
- **Blink-and-miss states** (a spinner or status that lasts < 1 s): mark the moment it appears, then freeze it in the edit with `(t, 'hold', 1.5)` and show an « Image figée » badge. Don't slow the footage down.
- In flows, keep `ui.pause()` short (300–800 ms); add reading time in the edit, where it's cheap to tune, not in the recording.

## Cursor
`record.mjs` draws a macOS-style white arrow (30 px, black outline), curved paths with a slight overshoot, duration scaled to distance, a press-scale + a click ripple, and fades it out while typing (`ui.type`). It reappears on the next `ui.move`/`click`.
**Click ripples are always on** (Arnaud, 26 Nov 2026): every click/tap shows a short ripple centred on the cursor point (46 px, ~0.38 s, grows and fades, never the button's shape, nothing persists). It is recorded in the footage, so don't add tap highlights in the composition. Opt out only for a specific demo with `config.ripple: false`; set its colour with `config.ripple: 'r,g,b'` (the project file gives the brand value).

## The broken "before"
Show it when it tells the story better than a sentence (a refusal, a dead end, a wrong result). Keep it short (5–15 s), badge it « Avant » (then « Maintenant »), and cut straight to the fix. Ways to get it, cheapest first; the project file has each one's commands:
1. The feature is behind a flag → record with the flag off.
2. Frontend-only change → swap the changed UI files back to the pre-feature commit in place (`git restore --source=<commit>^ --worktree -- <files>`), record, then **always** restore them (`git restore --source=HEAD --worktree -- <files>`, check `git status --short` is clean).
3. API change → a second stack in a throwaway worktree. Ask before doing this one. If the PR is already merged (`gh pr view --json mergeCommit`), the before is `<merge-commit>^`, not `origin/main`.

Never fake the before with edited screenshots or mock UI.

## House rules
- 1–2 min total. Captions in **French**, short: a title (≤ 60 chars) + one line.
- Audience and tone: the project file.
- Quote the product's own wording from the locale files when showing a limit or message.
- One caption per beat, never two on screen; a new visual beat every 4–8 s.
- Never fake app UI or results: everything inside the frame is a real recording.
- No music unless asked.

## Voice-over (ElevenLabs, voice « Benjamin »)
Chosen 2026-10-16 by Arnaud (« It's perfect »), replacing the local Chatterbox clone and Piper (too heavy / too choppy).
- **Key:** `~/.config/feature-demo/elevenlabs.key` (0600). Never print it. Where to get it again, its permissions and quota: `private/notes.md`. Get voice IDs from Arnaud / the Voice Library UI. ~1 credit per character.
- **Voice:** Benjamin `F9KUTOne5xOKqAbIU7yg`, `eleven_multilingual_v2`, `language_code=fr`, stability 0.4, style 0.3 (defaults in `scripts/eleven.py`).
- **Script:** `demos/<name>/voice.json`, `[{id, text}]`, one spoken French line per beat. Keep it shorter and more oral than the captions. Name the mechanism and the "why", not UI chrome. Proofread with Arnaud before generating.
- **Spell for the ear:** « arobase », « point com » for emails; the project file lists its own traps.
- **Generate:** `python3 ~/.claude/skills/feature-demo/scripts/eleven.py demos/<name>/voice.json demos/<name>/voice [--only id …]` → `<id>.wav` per line, a few seconds each. A 1-min demo ≈ 1.2k credits.
- **Mix:** `templates/narration.py <voicedir> narration.wav`: set `CUES` (line id → absolute start in the composition). It processes every line (×1.05 speed, trim pauses > 0.3 s, loudness −16 LUFS), places each at its cue and prints start → end so you can check for overlaps. Add it to the composition as `<audio src="narration.wav" data-start="0" data-duration=… data-track-index=…>`.
- **Fit picture to voice, never the reverse:** where a line is longer than its shot, freeze a frame in the edit (`(t, 'hold', seconds)` in `edit.py`). Captions start on their cue and end when the line ends.
- **Order of work:** generate the voice first, read the durations, add holds in `edit.py`, re-run it, then set `CUES`, the captions and the camera from the printed times.
- Legacy: `scripts/voice.py` (Chatterbox clone of Arnaud) is kept but not used; it froze his laptop.

## Gotchas
- The renderer seeks a paused GSAP timeline: only tweens on it show. CSS animations, WAAPI and `requestAnimationFrame` never render.
- `k.focus()` clamps the pan so the frame never shows outside the app: anything near an edge cannot be centred. Keep zooms ≤ 1.45 there and check the snapshot that the target stays in view.
- `templates/edit.py` renders a desktop pair AND a mobile pair; for a desktop-only demo, delete the `mbefore`/`mafter` clips and the second `render(...)` block.
- CDP screencast delivers CSS-pixel frames (1440×900) even at DPR 2: keep zooms ≤ 1.5×.
- `locator.boundingBox()` on a missing element waits 30 s; `mark()` uses a 1 s timeout.
- A tween-free tail ends the GSAP timeline early: add a no-op tween at the root `data-duration`.

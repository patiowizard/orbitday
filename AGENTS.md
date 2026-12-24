# Orbitday

## Current state · 24 December 2026

**Live at https://orbitday.andresmakes.net.** The owner approved implementation and release on 24 December 2026. This is a Svelte + Vite site with a TypeScript pixel renderer shared between Canvas and a Node.js/FFmpeg video endpoint. It runs as one container on Tommy behind HTTPS. See [PLAN.md](PLAN.md) for the agreed experience. Update and rollback steps live in the local Tommy project.

Verified locally with Node 26, FFmpeg and Chromium. `npm run check`, `node scripts/export-art.mjs --check`, `npm test` (49 tests), `npm run build` and `npm run test:e2e` (5 tests) passed. Start with `npm start` after building. GitHub Actions also passed WebKit and an MP4 export from the Docker image. The public site passed PNG and MP4 downloads in a phone-sized Chromium window. The owner opened both slides on an iPhone in Safari. Next up are checking the centered date field, the video share sheet and Instagram import on that phone.

**Live from `artistic-direction` at `099f29d`.** Motion runs in a local worker with one frame in flight. Planet surfaces rotate under fixed silhouettes. Both slides include the NASA credit and use Earth orbits. Type check, sprite export, 56 unit tests, build and six e2e tests in Chromium and WebKit passed. WebKit needed a retry with the download wait aligned to the 95 s client timeout. The 13-second release passed CI and a private MP4 export on Tommy in 8.5 seconds. Public PNG and MP4 downloads passed in phone-sized Chromium. Verify playback and sharing on physical iPhone Safari.

## Product contract

Ask only for a birthday. Return exactly two shareable 9:16 results with “Since I was born…” at the top. Both run through today, including fractional years. At 21½, show 21.5 Earth orbits on A and finish at 21.5 Earth orbits on B.

- **A · Still.** Large Earth orbit total. Seven smaller rows, each with the planet's original pixel sprite, planet name and orbit count. Keep these in a single list.
- **B · Animation.** Earth orbits accumulating at the top. All eight sprites orbit the Sun from above. Each long pixel trail uses a distinct color ramp drawn from its planet, then breaks up and flickers at the end. Leave untraveled arcs blank. Keep the tail visible through the slowdown and stop. Only trace the arc traveled since birth. Use the shared 13-second speed curve with a gentle start. The curve editor is hidden on the public site and opens on desktop with `?curve`. Use the edited curve for all exports. End on the result.

Keep the shared files free of user names, birth dates, controls and branding. Below each slide, keep one row: replay, Stats, Motion, share. Both icons are square pixel art. Embed “Real data from NASA” in dim Alagard between the lower corners. Use Alagard below the controls for share status. No theme picker, storytelling, trivia, extra stats, interactive planet breakdowns, taglines or closing screen. Use a slow, dithered pixel nebula in dark purple, red and blue. Clouds turn around the Sun and leave a ragged darker gap behind the planets. Tune them with `flow` in `src/nebula.ts`. No smooth gradients in the nebula. Keep bloom restrained and saturated around the art (`strength` in `src/bloom.ts`). Keep the twinkling stars large enough to read at phone size and clear of the lettering. Use the hand-placed gold pixel corner (one swept line and a small star, drawn at the nebula's pixel size) and Alagard for type. No landscape, permanent orbit lines, card grids or pill badges.

## Quality checks

- Author pixel grids individually. Commit editable sources, palette and lossless exports. No image generation or automatic pixelation. Check the same icons on both slides at phone size.
- One elapsed interval drives the stats, positions and counter. Test both endpoints, speed, trails, rounding and decoded frames. Keep scientific references in the project documentation.
- Keep preview and PNG local. The Node service runs FFmpeg only on explicit video export. The owner removed the on-page note about sending dates to the server. Keep dates out of logs, URLs, filenames and metadata. Clear temporary data after each job.
- Use stable error codes from [PLAN.md](PLAN.md) and keep preview, PNG and retry available after video failure. Verify the save and share flow on a phone with synthetic dates. Record any physical device checks still pending.

## Keeping this file current

- Record future approvals and changes of scope below. Update this summary with the agreed stack, milestones and next step. Keep detailed decisions in [PLAN.md](PLAN.md).
- With each milestone, update the current state, verified commands, checks still needed and what comes next. Keep [README.md](README.md) accurate. Use Git history for old drafts.
- Follow the local Tommy runbook before server work. Confirm the exact port, route, DNS and rollback before changing production. Keep credentials and operator backups outside Git.

## Decision log

- 2026-12-24 — Owner requested planning and GitHub setup before implementation. Created a private repository under the working name Orbitday.
- 2026-12-24 — Owner narrowed the product to a birthday input, orbit totals and a top-down animation. This supersedes the narrative, planet exploration and personalized ending in the first draft.
- 2026-12-24 — Owner specified planet-colored orbital trails and visible video error codes. Server encoding on Tommy is acceptable. The plan proposes a single server encoder for all MP4 exports.
- 2026-12-24 — Owner confirmed fractional years through today and long fading trails.
- 2026-12-24 — Owner prefers a 10-second animation with acceleration from 0–4 s and a very fast midpoint.
- 2026-12-24 — Owner approved the build. Implemented both slides with original indexed art, Alagard and an on-demand MP4 service. No production changes.
- 2026-12-24 — Owner replaced the first timing with a 20-second editable curve and requested dark space, tiny stars, smooth fading tails, two simple curving strokes per corner and consistent date casing.
- 2026-12-24 — Owner rejected the smooth gradients and scroll corners. Replaced them with a drifting dithered nebula, a hand-placed pixel corner and larger stars. This supersedes the gradient, tiny stars and two-stroke scrolls.
- 2026-12-24 — Owner loves the nebula and asked for it darker and much slower. Whole years never show “.0” in the counter.
- 2026-12-24 — Owner tuned the speed curve in the editor and chose it as the default.
- 2026-12-24 — Owner asked for chunkier corner pixels without the thin inner line, a slightly faster nebula, and clouds that circle the planets around a darker gap.
- 2026-12-24 — Owner approved the release with a DNS-only record through the existing Nginx Proxy Manager. Deployed `e7c1dfb`.
- 2026-12-24 — Owner reviewed the site on an iPhone. Hid the speed curve, removed the server note, replaced the buttons with one replay, Stats, Motion and share row, and added the NASA credit.
- 2026-12-24 — Owner asked for a new look on its own branch: bigger Earth years, flickering pixel trails, line boil on sprites and trails, light atmospheres and more glow. On first review the owner liked it but wanted less bloom, still saturated around the outside.
- 2026-12-24 — Owner requested smoother mobile Safari playback, rotating planet surfaces, fewer trail glints, a brief finale, Earth orbits on both slides, a smaller embedded NASA credit, and a Sun edge, Earth orbit band and dotted leaders on Stats. This supersedes the sprite boil and external credit.
- 2026-12-24 — Owner shortened Motion to 13 seconds with the same proportional speed curve and requested a brighter, longer final gleam. Each planet shines for 1.4 seconds.
- 2026-12-24 — Owner approved deployment for phone testing. Released `099f29d` on Tommy. Previous image `1a38751` retained for rollback.

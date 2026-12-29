# Orbitday

## Current state · December 2026

**Live at https://orbitday.andresmakes.net.** The owner approved implementation and release on 24 December 2026. This is a Svelte + Vite site with a TypeScript pixel renderer shared between Canvas and a Node.js/FFmpeg video endpoint. It runs as one container on Tommy behind HTTPS. See [PLAN.md](PLAN.md) for the agreed experience. Update and rollback steps live in the local Tommy project.

**Release management.** The last manual release used `0c0f184`. Use the private Tommy release history and `tommy status` for current production. The site code is unchanged by the migration. Motion uses a local worker with one frame in flight. The owner confirmed smooth iPhone playback. Instagram Story imports from Photos look correct, while direct sharing on iPhone looks washed out. The live MP4 has consistent limited-range SDR Rec. 709 tags.

**Deployed for phone testing.** Stats has a tapered Earth trail and centered leader dots. Both Suns use textured pixel art without rays. Native MP4 preparation starts on Motion. The owner tested `?fullrange` on an iPhone and it did not fix direct Instagram sharing, so it was removed. `?srgb` is the last planned attempt. It labels the same pixels with the sRGB transfer instead of Rec. 709. If that fails too, saving to Photos first is the answer. Verify the native sheet and Story colors on a physical iPhone before changing the default. Local type check, sprite check, 66 unit tests, build, six Chromium tests including MP4 and four targeted WebKit tests passed. Public PNG and MP4 exports passed for both URLs with a simulated share sheet. Tommy encoded the 15-second file in about 10 seconds. Instagram and the physical share sheet still need testing.

## Product contract

Ask only for a birthday. Return exactly two shareable 9:16 results with “I've been around…” at the top. Both run through today, including fractional years. At 21½, show 21.5 Earth orbits on A and finish at 21.5 Earth orbits on B.

- **A · Still.** Large Earth orbit total. Seven smaller rows, each with the planet's original pixel sprite, planet name and orbit count. Keep these in a single list.
- **B · Animation.** Earth orbits accumulating at the top. All eight sprites orbit the Sun from above. Each long pixel trail uses a distinct color ramp drawn from its planet, then breaks up and flickers at the end. Leave untraveled arcs blank. Keep the tail visible through the slowdown and stop. Only trace the arc traveled since birth. Use the shared 13-second speed curve with a gentle start. The curve editor is hidden on the public site and opens on desktop with `?curve`. Use the edited curve for all exports. End on the result. The exported MP4 holds there for two more seconds (`hold` in `src/curve.ts`), so it runs 15 seconds.

Keep the shared files free of user names, birth dates, controls and branding. Below each slide, keep one row: replay, Stats, Motion, share. Both icons are square pixel art. Embed “Real data from NASA” in dim Alagard between the lower corners. Use Alagard for share status, below the controls on desktop and beside Edit date on phones. No theme picker, storytelling, trivia, extra stats, interactive planet breakdowns, taglines or closing screen. Use a slow, dithered pixel nebula in dark purple, red and blue. Clouds turn around the Sun and leave a ragged darker gap behind the planets. Tune them with `flow` in `src/nebula.ts`. No smooth gradients in the nebula. Keep bloom restrained and saturated around the art (`strength` in `src/bloom.ts`). Keep the twinkling stars large enough to read at phone size and clear of the lettering. Use the hand-placed gold pixel corner (one swept line and a small star, drawn at the nebula's pixel size) and Alagard for type. No landscape, permanent orbit lines, card grids or pill badges.

## Quality checks

- Author pixel grids individually. Commit editable sources, palette and lossless exports. No image generation or automatic pixelation. Check the same icons on both slides at phone size.
- One elapsed interval drives the stats, positions and counter. Test both endpoints, speed, trails, rounding and decoded frames. Keep scientific references in the project documentation.
- Keep preview and PNG local. On devices with native MP4 sharing, opening Motion starts the server export so Share can open immediately once ready. Download-only devices start encoding on Share. The owner removed the on-page note about sending dates to the server. Keep dates out of logs, URLs, filenames and metadata. Clear temporary data after each job.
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
- 2026-12-24 — Owner approved the release with a DNS-only record through the existing Nginx Proxy Manager. Deployed `b03dba6`.
- 2026-12-24 — Owner reviewed the site on an iPhone. Hid the speed curve, removed the server note, replaced the buttons with one replay, Stats, Motion and share row, and added the NASA credit.
- 2026-12-24 — Owner asked for a new look on its own branch: bigger Earth years, flickering pixel trails, line boil on sprites and trails, light atmospheres and more glow. On first review the owner liked it but wanted less bloom, still saturated around the outside.
- 2026-12-24 — Owner requested smoother mobile Safari playback, rotating planet surfaces, fewer trail glints, a brief finale, Earth orbits on both slides, a smaller embedded NASA credit, and a Sun edge, Earth orbit band and dotted leaders on Stats. This supersedes the sprite boil and external credit.
- 2026-12-24 — Owner shortened Motion to 13 seconds with the same proportional speed curve and requested a brighter, longer final gleam. Each planet shines for 1.4 seconds.
- 2026-12-24 — Owner approved deployment for phone testing. Released `ff1012e` on Tommy. Previous image `2d3af88` retained for rollback.
- 2026-12-24 — Owner confirmed smooth iPhone playback and approved video preparation on opening Motion for native file sharing. Stats remains local. Updated the equatorial trail, Sun texture and dotted leaders. Compare native Story imports with and without `?fullrange` on an iPhone before changing the default range.
- 2026-12-24 — Owner approved deployment of both color ranges with the standard range as default. Aligned the Stats orbit to the sky grid, cropped the Sun farther, used Alagard periods, brightened both totals and chose “In my lifetime…” as the heading.
- 2026-12-24 — Deployed `05c8972` after CI and verifying both color ranges on Tommy. Roll back to `ff1012e` if needed.
- 2026-12-24 — Owner chose “I've been around…” as the heading on both slides and asked for “Font:” before the Alagard credit.
- 2026-12-24 — Owner asked for wild shooting stars at the finish and a gleam that covers each planet completely, then flashes. Light now fills the planets from Mercury outward and all eight flash together 0.9 seconds before the end. The final frame stays clean.
- 2026-12-24 — Owner tried a Santa hat for birthdays on December 24 and 25, then replaced it with glowing snowflakes around the total. On those days they take the place of the fireworks and stay through the last frame of Motion. See `src/snow.ts`.
- 2026-12-24 — Deployed `44cfd1b` with the owner's approval after CI, a private check on Tommy and public PNG and MP4 downloads. Roll back to `05c8972` if needed. Still to check on an iPhone: `?srgb` shared directly to an Instagram Story.
- 2026-12-24 — Owner asked for the exported video to stay on the finale two seconds longer, and for fewer, slightly bigger and more detailed snowflakes. The preview stays at 13 seconds.
- 2026-12-24 — Owner asked for the snowflakes on Stats too, a main UI about 60% closer to the screen edges on phones, and a background that continues past Safari's bars. The side gap on a 402 × 711 view went from 56 to 25 points, limited by height. On iPhone the sky is part of the page and runs behind the address bar. The status bar strip can only be a flat color, so clouds thin out into `#050412` near the edges. Not yet checked on a physical iPhone.
- 2026-12-24 — Owner asked for half as many shooting stars, each lasting 50% longer, all falling from top left to bottom right behind every other element, as long colorful streaks with little white. They follow the frame's 9:16 diagonal, about 60° from horizontal.
- 2026-12-24 — Deployed `0c0f184` with the owner's approval after CI, a private check on Tommy and public PNG and MP4 downloads. Roll back to `44cfd1b` if needed. Still to check on an iPhone: the sky behind Safari's address bar, the status bar blend, playback of the finale and `?srgb` shared directly to a Story.
- 2026-12-25 — Owner approved making the repository public with everything merged into a single `main` branch. Republished with a cleaned history, so commit IDs differ from the image tags on Tommy. Keep test dates synthetic.
- 2026-12-29 — Owner requested the first Tommy Deploy migration. Use the tested image from the main push workflow and the reviewed Unraid template. Preview with `tommy plan`, obtain the required approval, then verify public HTTPS, PNG, MP4 and the rollback image. A push alone never changes the running site.

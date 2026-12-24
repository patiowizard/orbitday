# Orbitday · implementation plan

**Implementation approved and built locally · 24 December 2026.** Proposed public address **orbitday.andresmakes.net**. Production deployment remains pending.

## One input, two slides

Ask “When were you born?” with a date field and a **Show** button. Show the still first. Swipe or use accessible controls to switch to the animation. Save or share either file independently. Controls stay outside both exports. Calculate the results and play the animation on the device. Devices that support native MP4 sharing prepare the video on opening Motion so a single tap can share the ready file. Other devices export on demand.

Both slides run through today, including the fraction of the current year. At 21½, A reads **21.5 Earth orbits** and B stops at **21.5 Earth orbits**. Use the same captured end date and rounding for both.

### A · PNG

“I've been around…” sits above a large Earth sprite and **21 Earth orbits** for a 21st birthday. Below, one aligned list of seven smaller rows in order from Mercury to Neptune, skipping Earth. Each row has just the planet's pixel icon, its name and its orbit count.

Use enough precision to distinguish the outer planets. For 21 Earth years, examples are Mercury **87.2 orbits**, Saturn **0.71 orbits** and Neptune **0.13 orbits**. Trim trailing zeros and show a small positive value as “<0.01” if it would round to zero. Keep numbers aligned. Center each dotted leader between visible glyphs. Taper the Earth trail from its equator toward both edges using the Motion palette and lighting. Show a textured, rayless solar limb at the top.

### B · MP4

“I've been around…” and a single Earth-orbit counter at the top. Below, a fixed overhead view of the Sun and eight orbiting sprites. Reuse the icons from A. Leave only the long pixel trail behind each planet. It starts thick and bright, thins to one pixel, then breaks up and flickers with small glints. Let it run out at the end of the traveled arc or three quarters of a lap, whichever is shorter. Keep the sprites sharp. No permanent rings.

Use a 13-second timeline. The default starts in motion, holds a gentle pace for 1.625 seconds, peaks at 4.745 seconds and eases down to a 0.325-second hold. The exported MP4 rests on the result for two more seconds while the sky and planets keep moving, so it runs 15 seconds. Once the total settles, shooting stars and fireworks cross the sky while light fills each planet, then all eight flash together. The last frame is clean, except that birthdays on December 24 and 25 swap the fireworks for glowing snowflakes that stay around the number. Stats shows them too. Integrate a smooth speed curve and normalize its area so every edit still takes the planets from birth to today. Keep the final count identical to slide A. Finish with brief pixel fireworks around the total and one bright 1.4-second gleam per planet. Embed the small NASA credit between the lower corners on both slides.

### Desktop timing controls

The speed graph is hidden from visitors. Add `?curve` to the address to show it to the right of Motion at widths of 860 px and up. Allow up to 20 points. Click to insert, drag to adjust, or enter exact time and relative speed. Include removal, reset, a synchronized playhead, a seek slider and replay. The graph never appears in the export. Keep edits for the current visit. A change cancels a pending render and invalidates an old download.

## Design rules

- Use a slow, dithered nebula in deep purple, red and blue that turns around a darker center, readable light type, [Alagard by Hewett Tsoi](https://www.dafont.com/alagard.font) and a small shared pixel palette. Use one hand-placed gold pixel corner, mirrored to all four, and shining stars on the page and both slides. Keep the stars and nebula still for reduced motion on the page. Verify font terms and credit the author on the site.
- On `artistic-direction`, [planet surfaces](src/spin.ts) rotate under fixed silhouettes at five steps per second. The [trail texture](src/trail.ts) flickers at the same cadence with sparse glints. Add a restrained, saturated glow around bright art without washing out its color ([src/bloom.ts](src/bloom.ts)). Give Earth the thickest atmosphere, the giants a soft one, Mars a faint one and Mercury none.
- Opus 5.6 drew the Sun and planets pixel by pixel in editable indexed grids. Check Earth and Saturn at their actual display sizes before completing the set. Save sources and PNGs. No generated images, downsampled photos, emoji substitutes or smoothing.
- Keep the rows together. Skip card grids, badges, glass panels and unrelated motion. Keep copy to the input, results and working controls. No names of people, full dates, prompts to reflect, facts, slogans, watermarks, or exploration screens.
- Review every extra element against the task of entering the date, reading the counts, following the motion or sharing the result. These checks draw on [Anthropic’s frontend guidance](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) and [Supercharge Design’s UI critique](https://supercharge.design/blog/60-signs-of-ai-slop-in-ui-design).

## Implementation

1. **Page and art.** [Svelte, Vite](https://svelte.dev/docs/svelte/getting-started) and strict TypeScript for one static page. Use a shared TypeScript pixel buffer for the animation. Canvas 2D displays it in the browser and exports the still. Draw type and sprites on a 270 × 480 grid with soft effects at 540 × 960. Scale 2× to 1080 × 1920. Keep text clear of Story controls. Include accessible text, keyboard navigation and tap-to-play for reduced motion.
2. **One calculation.** Use the visitor's local calendar date for today, normalize both dates to noon UTC and calculate fractional orbits from elapsed days and [JPL mean orbital periods](https://ssd.jpl.nasa.gov/planets/phys_par.html). Compute approximate angles from [JPL elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html) within their 1800–2050 range. Use compact ring spacing and exaggerated planet sizes. Verify sample dates against [Horizons](https://ssd-api.jpl.nasa.gov/doc/horizons.html) during development. No live lookups, accounts, analytics or database.
3. **Video export on Tommy.** Use one MP4 encoder for all devices. A small Node.js endpoint runs the same TypeScript timeline and pixel drawing code as the preview. Feed frames to [FFmpeg](https://ffmpeg.org/ffmpeg-codecs.html#libx264_002c-libx264rgb) at a fixed frame rate, scale with nearest-neighbor sampling and return a silent H.264 MP4. Start with CPU encoding and one render at a time. Limit request frequency and render duration. Cancel abandoned jobs. No queue service or GPU access needed for the first test.
4. **Privacy and sharing.** For video preparation, send the birthday, end date, bounded speed points and range flag via a POST body. Reuse the file on replay. Invalidate it on date or curve edits. Use HTTPS in production. Validate inputs and fix the duration and resolution on the server. Never log request bodies or put dates in URLs, filenames or metadata. Disable response caching. Keep temporary files in memory-backed storage and clean up on success, failure or cancellation. Offer [file sharing](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share) on a fresh tap when ready, plus download. PNG export stays local.
5. **Verify.** Test leap days, future dates, newborns, fractional ages and matching counts on both slides. Compare the preview and decoded video at the start, peak speed and end. Check trail placement and color after compression. Time a full render on Tommy before launch. Test failure, retry, privacy, cleanup, iPhone Safari save/share and Instagram import. Run type checks, Vitest, Playwright and a production build before release.

### If the video fails

Show the code, a short message and a retry action beside the export control. Keep the animation, date and PNG available. Never put errors in the slides.

| Code | Message |
| --- | --- |
| `VIDEO_BUSY` | Another video is rendering. Try again shortly. |
| `VIDEO_ENCODE` | Couldn’t create the MP4. Try again. |
| `VIDEO_TIMEOUT` | The video took too long. Try again. |
| `VIDEO_INVALID` | Check your birth date. |
| `VIDEO_NETWORK` | Couldn’t reach the server. Check your connection. |

## Deployment on Tommy

Released on 24 December 2026 through the existing Nginx Proxy Manager with TLS and a DNS-only record. The steps below are the original plan. The Cloudflare Tunnel option was not used.

1. Package the static site, Node.js endpoint and FFmpeg in one non-root image tagged with the Git commit. Serve both the page and the export endpoint on the same origin. Limit container CPU and memory. Transfer over SSH. Use a matching Unraid Docker Manager template in the Websites group, bridge networking and a proposed host mapping of 4175 to 8080. No persistent app data or new router forward. Verify local health, template editability and restart behavior.
2. Prefer the existing [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/) with a public HTTPS hostname pointing to the server's LAN HTTP service on the approved port. The available Cloudflare credential covers DNS only. The owner would add the published application route in Zero Trust. Check whether that creates the proxied CNAME before making a separate record. The alternative is the existing Nginx Proxy Manager with TLS and DNS-only routing, which needs a plan for home IP changes.
3. Follow the local Tommy runbook. Confirm the port, access method, template and exact DNS change with the owner, back up before writes and keep infrastructure details outside this repo. Verify external HTTPS, DNS, assets and mobile export through the public route, including render timeouts and cache behavior. Retain the last working image and template for rollback. For a failed first launch, withdraw the new public route with owner approval.

## Review status

The original 10-second prototype has been superseded by the editable 13-second version. See [AGENTS.md](AGENTS.md) for verification and remaining release checks.

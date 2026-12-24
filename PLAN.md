# Orbitday · implementation plan

**Implementation approved and built locally · 24 December 2026.** Proposed public address **orbitday.andresmakes.net**. Production deployment remains pending.

## One input, two slides

Ask “When were you born?” with a date field and a **Show** button. Show the still first. Swipe or use accessible controls to switch to the animation. Save or share either file independently. Controls stay outside both exports. Calculate the results and play the animation on the device. Only a request to export the video sends dates to the server.

Both slides run through today, including the fraction of the current year. At 21½, A reads **21.5 Earth orbits** and B stops at **21.5 Earth years**. Use the same captured end date and rounding for both.

### A · PNG

“Since I was born…” sits above a large Earth sprite and **21 Earth orbits** for a 21st birthday. Below, one aligned list of seven smaller rows in order from Mercury to Neptune, skipping Earth. Each row has just the planet's pixel icon, its name and its orbit count.

Use enough precision to distinguish the outer planets. For 21 Earth years, examples are Mercury **87.2 orbits**, Saturn **0.71 orbits** and Neptune **0.13 orbits**. Trim trailing zeros and show a small positive value as “<0.01” if it would round to zero. Keep numbers aligned. No diagram on this slide.

### B · MP4

“Since I was born…” and a single Earth-years counter at the top. Below, a fixed overhead view of the Sun and eight orbiting sprites. Reuse the icons from A. Give each planet a distinct color sampled from its sprite. Use it for a faint orbit line and a long, brighter trail that follows the same curve behind the sprite. Fade gradually from full color at the planet to the faint orbit line at the tail. For example, Earth leaves blue, Mars rust red and Neptune indigo. Keep the trails thin enough that neighboring paths stay distinct. The counter and all eight positions follow the same clock. Hold the final positions and number, then stop.

Target 10 seconds total. Accelerate smoothly from rest for the full first four seconds. The remaining timing is peak speed from 4–6 s, gradual deceleration from 6–9.5 s and a final hold until 10 s.

Use half-cosine speed ramps joined smoothly to the fast middle. Integrate the speed and divide by the total area (5.75 seconds at peak speed) so every age lands exactly on the result. For 21 years, the clock peaks at about 3.65 Earth years per second. The last three Earth orbits take about 2.5 seconds, including about 1.7 seconds for the final lap.

Keep sprites visible at peak speed. Start by testing a tail up to three quarters of a lap long. Measure the fade along the orbit so the tail stays long as the animation slows and holds on the final frame. Cap it at the arc actually traveled since birth. A planet that has completed 0.13 orbits leaves only that arc. Never stack repeated laps into a solid band. Sample the arc between frames to draw a continuous trail, including when Mercury crosses the starting angle. Test 60 fps export and 30 fps playback. At age 21 the peak clock rate corresponds to about 15.2 Mercury laps per second on average, fast enough to appear reversed at 30 fps. Integrate motion along the swept arc when a sprite would jump too far between frames. Check for flicker and apparent reversal on a phone and after sharing. Preserve the fast midpoint and actual lap counts. The last frame must match A's Earth value. No cutaway, closing message or extra slide.

## Design rules

- Use a solid dark field, readable light type, [Alagard by Hewett Tsoi](https://www.dafont.com/alagard.font) and a small shared pixel palette. Try a restrained pixel corner detail only if it leaves the numbers and paths clear. Verify font terms and credit the author on the site.
- Opus 5.6 drew the Sun and planets pixel by pixel in editable indexed grids. Check Earth and Saturn at their actual display sizes before completing the set. Save sources and PNGs. No generated images, downsampled photos, emoji substitutes or smoothing.
- Keep the rows together. Skip card grids, badges, glass panels, gradients, glows, decorative particles and unrelated animation. Keep copy to the input, results and working controls. No names of people, full dates, prompts to reflect, facts, slogans, watermarks, or exploration screens.
- Review every extra element against the task of entering the date, reading the counts, following the motion or sharing the result. These checks draw on [Anthropic’s frontend guidance](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) and [Supercharge Design’s UI critique](https://supercharge.design/blog/60-signs-of-ai-slop-in-ui-design).

## Implementation

1. **Page and art.** [Svelte, Vite](https://svelte.dev/docs/svelte/getting-started) and strict TypeScript for one static page. Use a shared TypeScript pixel buffer for the animation. Canvas 2D displays it in the browser and exports the still. Start at 270 × 480 and scale exactly 4× to 1080 × 1920. Keep text clear of Story controls. Include accessible text, keyboard navigation and tap-to-play for reduced motion.
2. **One calculation.** Use the visitor's local calendar date for today, normalize both dates to noon UTC and calculate fractional orbits from elapsed days and [JPL mean orbital periods](https://ssd.jpl.nasa.gov/planets/phys_par.html). Compute approximate angles from [JPL elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html) within their 1800–2050 range. Use compact ring spacing and exaggerated planet sizes. Verify sample dates against [Horizons](https://ssd-api.jpl.nasa.gov/doc/horizons.html) during development. No live lookups, accounts, analytics or database.
3. **Video export on Tommy.** Use one MP4 encoder for all devices. A small Node.js endpoint runs the same TypeScript timeline and pixel drawing code as the preview. Feed frames to [FFmpeg](https://ffmpeg.org/ffmpeg-codecs.html#libx264_002c-libx264rgb) at a fixed frame rate, scale with nearest-neighbor sampling and return a silent H.264 MP4. Start with CPU encoding and one render at a time. Limit request frequency and render duration. Cancel abandoned jobs. No queue service or GPU access needed for the first test.
4. **Privacy and sharing.** Explain next to the video export control that the server uses the dates to create the file. Send the birth date and the preview's end date only on that action via an HTTPS POST body. Validate the dates and keep all render settings fixed. Never log request bodies or put dates in URLs, filenames or metadata. Disable response caching. Keep temporary files in memory-backed storage and clean up on success, failure or cancellation. Offer [file sharing](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share) on a fresh tap when ready, plus download. PNG export stays local.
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

Read-only checks on 24 December found SSH working, the tunnel connector and Nginx Proxy Manager running, no matching hostname or wildcard in Cloudflare, and no observed TCP listener on candidate port 4175. Recheck at release. Nothing is reserved.

1. Package the static site, Node.js endpoint and FFmpeg in one non-root image tagged with the Git commit. Serve both the page and the export endpoint on the same origin. Limit container CPU and memory. Transfer over SSH. Use a matching Unraid Docker Manager template in the Websites group, bridge networking and a proposed host mapping of 4175 to 8080. No persistent app data or new router forward. Verify local health, template editability and restart behavior.
2. Prefer the existing [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/) with a public HTTPS hostname pointing to the server's LAN HTTP service on the approved port. The available Cloudflare credential covers DNS only. The owner would add the published application route in Zero Trust. Check whether that creates the proxied CNAME before making a separate record. The alternative is the existing Nginx Proxy Manager with TLS and DNS-only routing, which needs a plan for home IP changes.
3. Follow the local Tommy runbook. Confirm the port, access method, template and exact DNS change with the owner, back up before writes and keep infrastructure details outside this repo. Verify external HTTPS, DNS, assets and mobile export through the public route, including render timeouts and cache behavior. Retain the last working image and template for rollback. For a failed first launch, withdraw the new public route with owner approval.

## Review status

The owner approved the two-slide build, including fractional years through today and long fading trails. The implementation uses 4 seconds of acceleration, 2 seconds at peak, 3.5 seconds of deceleration and a half-second hold. Each trail follows up to three quarters of a lap. MP4 rendering uses the same frames at 60 fps. See [AGENTS.md](AGENTS.md) for verification and remaining release checks.

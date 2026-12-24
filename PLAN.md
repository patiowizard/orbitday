# Orbitday · proposal for review

**Planning only · 24 December 2026.** Working address **orbitday.andresmakes.net**. The owner has specified the two results below. Implementation and launch are pending approval.

## One input, two slides

Ask “When were you born?” with a date field and a **Show** button. Show the still first. Swipe or use accessible controls to switch to the animation. Save or share either file independently. Controls stay outside both exports. Keep the birthday on the device.

### A · PNG

“Since I was born…” sits above a large Earth sprite and **21 Earth orbits** for a 21st birthday. Below, one aligned list of seven smaller rows in order from Mercury to Neptune, skipping Earth. Each row has just the planet's pixel icon, its name and its orbit count.

Use enough precision to distinguish the outer planets. For 21 Earth years, examples are Mercury **87.2 orbits**, Saturn **0.71 orbits** and Neptune **0.13 orbits**. Trim trailing zeros and show a small positive value as “<0.01” if it would round to zero. Keep numbers aligned. No diagram on this slide.

### B · MP4

“Since I was born…” and a single Earth-years counter at the top. Below, a fixed overhead view of the Sun and eight orbiting sprites. Reuse the icons from A. Each planet leaves a trail. The counter and all eight positions follow the same clock. Hold the final positions and number, then stop.

Proposed timing is 14 seconds of motion and a one-second hold. Ease in from rest, reach peak speed halfway and ease all the way back to rest. For normalized time u, elapsed fraction is `6u⁵ − 15u⁴ + 10u³`. Its speed is a symmetric bell. For 21 years, the last three Earth orbits take about four seconds in total, with about 2.6 seconds for the last one alone.

Keep sprites visible at peak speed. Sample the arc between frames to draw a continuous trail, including when Mercury crosses the starting angle. Check for strobing or apparent backward motion on a phone and in the saved video. The last frame must match A's Earth value. No cutaway, closing message or extra slide.

## Design rules

- Use a solid dark field, readable light type, [Alagard by Hewett Tsoi](https://www.dafont.com/alagard.font) and a small shared pixel palette. Try a restrained pixel corner detail only if it leaves the numbers and paths clear. Verify font terms and credit the author on the site.
- After approval, have Opus 5.6 draw the Sun and planets pixel by pixel in editable indexed grids. Check Earth and Saturn at their actual display sizes before completing the set. Save sources and PNGs. No generated images, downsampled photos, emoji substitutes or smoothing.
- Keep the rows together. Skip card grids, badges, glass panels, gradients, glows, decorative particles and unrelated animation. Keep copy to the input, results and working controls. No names of people, full dates, prompts to reflect, facts, slogans, watermarks, or exploration screens.
- Review every extra element against the task of entering the date, reading the counts, following the motion or sharing the result. These checks draw on [Anthropic’s frontend guidance](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) and [Supercharge Design’s UI critique](https://supercharge.design/blog/60-signs-of-ai-slop-in-ui-design).

## Implementation after approval

1. **Page and art.** [Svelte, Vite](https://svelte.dev/docs/svelte/getting-started) and strict TypeScript for one static page. Canvas 2D for both portrait exports. Start at 270 × 480 and scale exactly 4× to 1080 × 1920. Keep text clear of Story controls. Include accessible text, keyboard navigation and tap-to-play for reduced motion.
2. **One calculation.** Use the visitor's local calendar date for today, normalize both dates to noon UTC and calculate fractional orbits from elapsed days and [JPL mean orbital periods](https://ssd.jpl.nasa.gov/planets/phys_par.html). Compute approximate angles from [JPL elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html) within their 1800–2050 range. Use compact ring spacing and exaggerated planet sizes. Verify sample dates against [Horizons](https://ssd-api.jpl.nasa.gov/doc/horizons.html) during development. No live lookups, accounts, analytics or database.
3. **Export early.** Test silent H.264 MP4 on a physical iPhone in Safari using [WebCodecs](https://developer.mozilla.org/en-US/docs/Web/API/VideoEncoder/isConfigSupported_static) and [Mediabunny](https://mediabunny.dev/guide/quick-start). Try [MediaRecorder](https://webkit.org/blog/11353/mediarecorder-api/) where supported. Offer [file sharing](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share) on a user tap and download otherwise. Check Instagram import manually. Keep the still and in-page animation available if encoding fails. No upload fallback without approval.
4. **Verify.** Test leap days, future dates, newborns, fractional ages, very fast orbits and consistent rounding across slides. Check decoded video frames, small screens, accessibility and absence of dates in requests, storage, metadata and filenames. Orbit counts can still suggest a birthday. Run type checks, Vitest, Playwright and a production build before release.

## Deployment on Tommy

Read-only checks on 24 December found SSH working, the tunnel connector and Nginx Proxy Manager running, no matching hostname or wildcard in Cloudflare, and no observed TCP listener on candidate port 4175. Recheck at release. Nothing is reserved.

1. Package the built files in a small non-root static web image tagged with the Git commit. Transfer over SSH. Use a matching Unraid Docker Manager template in the Websites group, bridge networking and a proposed host mapping of 4175 to 8080. No persistent app data or new router forward. Verify local health, template editability and restart behavior.
2. Prefer the existing [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/) with a public HTTPS hostname pointing to the server's LAN HTTP service on the approved port. The available Cloudflare credential covers DNS only. The owner would add the published application route in Zero Trust. Check whether that creates the proxied CNAME before making a separate record. The alternative is the existing Nginx Proxy Manager with TLS and DNS-only routing, which needs a plan for home IP changes.
3. Follow the local Tommy runbook. Confirm the port, access method, template and exact DNS change with the owner, back up before writes and keep infrastructure details outside this repo. Verify external HTTPS, DNS, assets and mobile export. Retain the last working image and template for rollback. For a failed first launch, withdraw the new public route with owner approval.

## Choices to confirm

- Proposed endpoint is today, including fractional Earth years. The alternative is stopping at the last birthday.
- Proposed trails are short and fading. The alternative is keeping each path drawn.

The two-slide scope is settled. The owner will review the plan before implementation. Deployment stays manual and separate.

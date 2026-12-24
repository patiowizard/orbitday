# Orbitday · proposal for review

**Draft, 24 December 2026.** Only repository setup and planning have started. [AGENTS.md](AGENTS.md) tracks approval and current work.

> **How far have the planets moved since you were born?**
>
> [ Birth date ]   **Set it in motion**

Keep **Orbitday** and use **orbitday.andresmakes.net**. The name fits in a Story corner, sounds like a birthday and gives people a word they can remember after the video disappears. The question tells them what they get.

## The first visit

Open on a living, top-down solar system inside a fine pixel border. Show today's positions behind one date field. No sign-up, location or birth time. A tap starts a 15-second portrait film. Hold on the result so the visitor can replay it, save it or explore a planet.

### Storyboard for a 21st birthday

| Time | What the viewer sees |
| --- | --- |
| 0–3 s | “The day you were born.” Eight planets settle at their estimated birth positions. A tiny hollow diamond marks each starting point. |
| 3–9 s | Years pass. Earth's trail closes into a gold circle. One counter follows Earth. The inner planets draw continuous bands when individual laps would flicker. |
| 9–11 s | Time slows to today. Each planet resolves into its own sprite. “21 years on Earth.” |
| 11–15 s | The other paths dim. Saturn's starting diamond and the untraveled arc stay lit. “On Saturn, you haven’t turned one yet.” |

The detail view adds “Your first Saturn birthday is about 8 Earth years away.” Select an unfinished orbit with a visible gap for each age and compute the line from the same data as the scene. Use months or days near a milestone. A newborn sees the starting sky. Avoid a countdown that rounds to zero. The final still can stand on its own with a compact fact, a planet label and a small site credit.

**After playback** let people scrub between birth and today and tap any planet for orbits, local years and remaining solar days, and axial rotations. Show Earth's estimated path length around the Sun in miles and kilometres. Keep the explanation of reference frames one tap away. Defer galaxy travel, accounts, comparison mode and additional themes unless chosen for launch.

### Three creative directions from Claude Opus 5.6

| Direction | Opening | Visual idea |
| --- | --- | --- |
| **Orbitday · recommended** | How far have the planets moved since you were born? | Ink blue, bone and old gold. A break in the astronomical clock border echoes the unfinished orbit. |
| The Shape of That Day | Where were the planets when you arrived? | Plum and silver tapestry. A red thread connects the eight birth positions and remains faintly visible under today's pattern. |
| Passenger | How far have you gone without noticing? | A teal and amber ship's window opens on Earth. The camera pulls back to reveal the distance Earth has carried you around the Sun. |

**Art direction.** After approval, have Opus draw the Sun, Earth, Saturn and a corner tile pixel by pixel in editable indexed grids. Review their silhouettes at phone size in one still before extending the set to all eight planets. Keep sources, palette and lossless PNG exports in Git. No image generation or automatic pixelation. Start at 270 × 480 with a small shared palette, enlarge exactly 4× with nearest-neighbor sampling and reserve space for Story controls. Use [Hewett Tsoi's Alagard](https://www.dafont.com/alagard.font) for display text, credit the author and verify the distributed font terms before bundling. Test numerals and names separately for legibility.

## How it works

- **[Svelte with Vite](https://svelte.dev/docs/svelte/getting-started) and strict TypeScript.** One static page. Svelte handles the form, playback, sharing and accessible text. Canvas 2D draws pixel art. One function renders an exact point in the timeline for playback, scrubbing, PNG and MP4. No database, third-party trackers or application server in the proposed version.
- **Astronomy.** Bundle [JPL orbital elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html) and [physical parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html). Use noon UTC for both calendar dates, taking today from the visitor's local calendar. Support 1800 through today within the 2050 model limit. Use calendar age for birthdays. Estimate planetary years from elapsed time and mean periods. Account for retrograde spin when converting rotations into solar days.
- **Geometry.** Preserve projected heliocentric angles as seen from ecliptic north. Compress orbit spacing and exaggerate body sizes, with a visible scale note. Trace the actual projected arc between the start and end angles. Keep mean-period counts separate from that arc. Compare sample dates with [JPL Horizons](https://ssd-api.jpl.nasa.gov/doc/horizons.html) during development. Never send visitor dates to JPL.
- **Media.** Target silent 1080 × 1920 H.264 MP4 at 30 fps and a separately composed PNG. Test [WebCodecs support](https://developer.mozilla.org/en-US/docs/Web/API/VideoEncoder/isConfigSupported_static) and load [Mediabunny](https://mediabunny.dev/guide/quick-start) on demand. Try [MediaRecorder](https://webkit.org/blog/11353/mediarecorder-api/) where MP4 recording works. Keep replay and PNG available on unsupported phones. Any server rendering needs a new privacy decision.
- **Sharing.** Prepare the file, then use a fresh Share tap with [Web Share](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share) if the device accepts that file. Always provide download and manual upload instructions. [Meta's direct Stories handoff](https://developers.facebook.com/docs/instagram-platform/sharing-to-stories/) is for native apps. Never promise a particular share destination.
- **Privacy.** Default to age only, with optional first name. Keep dates out of shared captions, URLs, metadata, filenames, storage and network requests. Preview exactly what will be shared. Planet positions and detailed counts can still give clues to a birthday.

## Delivery order after approval

1. **Prove the two risks first.** Review the art still and run a short export test on a physical iPhone in Safari. Check save, playback, share and Instagram import. Decide fallback scope before investing in the full film.
2. **Build the timeline.** Test all eight planets against dated fixtures. Cover leap days, time zones, newborns, future dates, retrograde spin and transitions between featured planets.
3. **Finish the experience.** Complete sprites, accessible controls, reduced-motion still, exploration and both exports. Check small screens, keyboard operation and decoded video frames. Verify no personal data leaves the page. Run type checks, Vitest, Playwright and a production build in GitHub Actions.
4. **Review a release.** Show the result and known device limits. Keep deployment manual so a push cannot publish an unreviewed build.

## Deployment on Tommy

Read-only checks on 24 December found SSH working, the tunnel connector and Nginx Proxy Manager running, no matching hostname or wildcard in Cloudflare, and no observed TCP listener on candidate port 4175. Recheck at release. Nothing is reserved.

1. Package the built files in a small non-root static web image tagged with the Git commit. Transfer over SSH. Use a matching Unraid Docker Manager template in the Websites group, bridge networking and a proposed host mapping of 4175 to 8080. No persistent app data or new router forward. Verify local health, template editability and restart behavior.
2. Prefer the existing [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/routing-to-tunnel/) with a public HTTPS hostname pointing to the server's LAN HTTP service on the approved port. The available Cloudflare credential covers DNS only. The owner would add the published application route in Zero Trust. Check whether that creates the proxied CNAME before making a separate record. The alternative is the existing Nginx Proxy Manager with TLS and DNS-only routing, which needs a plan for home IP changes.
3. Follow the local Tommy runbook. Confirm the port, access method, template and exact DNS change with the owner, back up before writes and keep infrastructure details outside this repo. Verify external HTTPS, DNS, assets and mobile export. Retain the last working image and template for rollback. For a failed first launch, withdraw the new public route with owner approval.

## Open choices

- Should the Story play first or should visitors explore first?
- Which visual direction and ending should lead? Should the ending vary by age?
- What personal details belong in a shared file?
- Is an on-device fallback sufficient if a phone cannot export MP4?
- Is Orbitday the name to keep? Is the proposed public route acceptable in principle?

Approval of this plan authorizes only the scope the owner explicitly chooses. Live changes are a separate step.

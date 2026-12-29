# Orbitday

**[orbitday.andresmakes.net](https://orbitday.andresmakes.net)**

Enter a birthday. Save a portrait PNG of all eight orbit counts or watch a 13-second, top-down time lapse and export it as a 15-second MP4 that holds on the result.

On desktop, visit `/?curve` and open **Motion** to edit playback. Click the graph to add a point or drag a point to adjust speed. Higher values give that part of the animation more of the total motion. Scrub or replay to check your changes. The MP4 follows your curve. Refreshing restores the default.

## Run locally

Use Node.js 24+ and FFmpeg with libx264 on Linux. Video exports use a private temporary directory under `/dev/shm`. From the project directory run the following commands.

```sh
npm ci
npm run build
npm start
```

Open [localhost on port 8080](http://127.0.0.1:8080). For live reload run `npm run dev` in a second terminal. Vite forwards video requests to the Node service on port 8080.

## Checks

```sh
npm run check
node scripts/export-art.mjs --check
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The end-to-end suite runs its own instance on loopback port 4459 and encodes a real video. CI also exercises WebKit and the container. To run the image locally with Docker, build and run it from the repository root.

```sh
docker build -t orbitday .
docker run --rm -p 127.0.0.1:8080:8080 orbitday
```

## Implementation

- [Astronomy](src/astro.ts) uses [JPL's approximate elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html) and [mean periods](https://ssd.jpl.nasa.gov/planets/phys_par.html). The orbits use compressed spacing, with angles checked against [Horizons](tests/astro.test.ts). Earth uses the Earth–Moon barycenter. Dates are sampled at noon UTC, from 1800 through today within the 2050 model limit.
- [Artwork](src/art.ts) consists of editable silhouettes and surface strips. The [rotation](src/spin.ts) is illustrative. Run `node scripts/export-art.mjs` after edits. [Alagard](https://www.dafont.com/alagard.font) is by Hewett Tsoi. Run `python scripts/font.py` with Pillow to rebuild its glyph masks and the smaller embedded NASA credit.
- [Renderer](src/render.ts) draws the same 540 × 960 frames for Canvas and FFmpeg. The PNG and silent H.264 video are enlarged 2× without smoothing. Planet sizes are illustrative. During playback a [worker](src/playback.worker.ts) reuses a single output buffer and skips stale frames. On narrow screens the page background pauses while the slide sky continues moving.
- Stats, PNG generation and playback run locally. On devices supporting native MP4 sharing, opening Motion also sends the birthday, end date, curve and color range to the [video endpoint](server/app.ts) to prepare the file. Otherwise, Share starts the export. The service accepts one job at a time, never logs the request body, disables caching, and removes temporary files after each job. The results can reveal an approximate birthday.
- To compare direct Instagram Story sharing on iPhone, use the same date at `/` (Rec. 709 label) and `/?srgb` (sRGB label). The pixels are identical. Saving to Photos and posting from there already looks correct.
- [Plan](PLAN.md) and [working notes](AGENTS.md) cover decisions and launch checks. Pushes run CI. A push to main also saves the smoke-tested Linux image as a GitHub Actions artifact for 14 days. Tommy Deploy verifies the commit and artifact before a separately approved release. Run the Orbitday checks workflow manually to verify public HTTPS after cutover.

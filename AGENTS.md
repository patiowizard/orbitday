# Orbitday

## Current state · 2026-12-24

**Discovery. The build is awaiting owner approval.** The repository and planning documents are in scope. Keep implementation, artwork, infrastructure changes and publishing on hold. The next step is to settle the open choices in [PLAN.md](PLAN.md) with the owner.

## What we are making

A visitor enters a birth date and watches the eight planets move from that day to today, viewed from above the Sun. Make the passage of a lifetime legible on a phone. The original brainstorm prioritizes a shareable vertical animation and still image. The order of the experience and the final takeaway are open.

The owner wants original pixel art for each planet, Alagard-style fantasy lettering, considered edges and hosting on the owner's server under andresmakes.net. Orbitday is the working name. The existing SVG is a repository placeholder.

## How to keep the plan current

- Read this file and [PLAN.md](PLAN.md) before starting. Keep the detailed plan there and a short working summary here.
- When the owner approves a direction, record the date, scope and any conditions below. Update the plan and replace this file's open choices with the agreed experience, stack and milestones. A suggestion or an unanswered question stays open.
- In the same change as each milestone, update current state, next step, verified commands, tests run and remaining risks. Keep the README accurate. Preserve the reason for any reversed decision in a short dated entry. Use Git history for superseded drafts.
- Distinguish approval to build from approval to publish. Confirm the exact host, port, routing, DNS and rollback with the owner before changing production. Follow the current local Tommy runbook for server work. Keep credentials, network inventory and operator backups out of Git.

## Quality rules

- Artist-authored pixel grids or editable pixel files only. Keep the palette and source alongside the exported sprites. No image generation, tracing generated work, photo reduction or smoothing. Review the actual pixels at native and phone size.
- Keep positions, elapsed orbits, rotations and solar days distinct. Cite the data, test reference dates and label approximations. Never add distances across different reference frames.
- Treat birth dates as private. Use synthetic examples for tests and screenshots. Check what appears in shared media as well as in requests and filenames.
- Review the same scene on a phone, in a still and in a decoded video. Provide readable text and a reduced-motion route. Record missing physical device checks explicitly.

## Decision log

- 2026-12-24 — Owner requested planning and GitHub setup before implementation. Private repository initialized under the working name. No build or deployment approval recorded.

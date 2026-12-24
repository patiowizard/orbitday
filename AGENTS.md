# Orbitday

## Current state · 24 December 2026

**Planning only.** The owner clarified the scope. Review [PLAN.md](PLAN.md) for proposed timing, art, stack and deployment. Settle the remaining choices and get approval before building the app or creating artwork. Live changes are a separate decision.

## Product contract

Ask only for a birthday. Return exactly two shareable 9:16 results with “Since I was born…” at the top.

- **A · Still.** Large Earth orbit total. Seven smaller rows, each with the planet's original pixel sprite, planet name and orbit count. Keep these in a single list.
- **B · Animation.** Earth years passing at the top. All eight sprites orbit the Sun from above, each leaving a trail. One clock accelerates smoothly to a midpoint peak and slows progressively over the final orbits. End on the result.

Keep the shared files free of user names, birth dates, controls and branding. No storytelling, trivia, extra stats, interactive planet breakdowns, taglines or closing screen. No generic card grids, pill badges, glowing gradients or decorative motion. Use Alagard and intentional pixel details.

## Quality checks

- Author pixel grids individually. Commit editable sources, palette and lossless exports. No image generation or automatic pixelation. Check the same icons on both slides at phone size.
- One elapsed interval drives the stats, positions and counter. Test both endpoints, speed, trails, rounding and decoded frames. Keep scientific references in the project documentation.
- Process the birthday locally. Use synthetic dates for tests. Check requests, shared media and filenames. Verify the save and share flow on a phone and record any physical device checks still pending.

## Keeping this file current

- When the owner approves the plan, record the date and scope below. Update this summary with the agreed stack, milestones and next step. Keep detailed decisions in [PLAN.md](PLAN.md).
- With each milestone, update the current state, verified commands, checks still needed and what comes next. Keep [README.md](README.md) accurate. Use Git history for old drafts.
- Follow the local Tommy runbook before server work. Confirm the exact port, route, DNS and rollback before changing production. Keep credentials and operator backups outside Git.

## Decision log

- 2026-12-24 — Owner requested planning and GitHub setup before implementation. Created a private repository under the working name Orbitday.
- 2026-12-24 — Owner narrowed the product to a birthday input, orbit totals and a top-down animation. This supersedes the narrative, planet exploration and personalized ending in the first draft.

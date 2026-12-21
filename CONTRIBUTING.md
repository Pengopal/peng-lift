# Contributing to peng-lift

Thanks for helping. This page covers how the repository is laid out, how to run it, and the rules every change
follows.

## Getting set up

You need Node.js 24 or newer, and Chrome for the browser tests. Run `npm ci`, then `npm run dev`.

## Repository layout

| Path | What lives there |
|---|---|
| `src/simulation.ts` | The engine: seeded arrivals, the nine dispatchers, car motion and metrics. No DOM |
| `src/model.ts` | Voxel geometry for the towers, cars, people and street |
| `src/view.ts` | Three.js scene, camera and orbit controls |
| `src/software.ts` | Canvas fallback when WebGL is unavailable |
| `src/main.ts` | Pages, controls, charts and rankings |
| `src/routes.ts` | Every address the site has; the build writes one HTML file for each |
| `src/guide.ts` | The Algorithms overview and the page for each algorithm |
| `src/lessons.ts` | What each algorithm page says, and the calls its animation shows |
| `src/film.ts`, `src/stage.ts`, `src/player.ts` | Record, draw and play the animated examples |
| `scripts/` | Builds the pages and the offline copy, and measures the algorithms |
| `tests/` | Engine tests (`node:test`) and browser tests (Playwright) |

## Making a change

1. **Branch** from `main` (`feat/…`, `fix/…`, `docs/…`).
2. **Write the failing test first**, then the code. Bug fixes start with a test that reproduces the bug.
3. **Keep tests useful.** Test behaviour people depend on (fair comparisons, rider counts, what the user sees), not
   implementation details.
4. **Run the checks** before pushing:

   ```bash
   npm test
   ```

   ```bash
   npm run build
   ```

   ```bash
   npm run test:ui
   ```

5. **Open a pull request** against `main` with what changed, why, and how you tested it. CI must be green, and every
   merge to `main` deploys to [lift.pengopal.com](https://lift.pengopal.com).

## Rules every change follows

- **Keep comparisons fair.** Every dispatcher sees the same seeded arrivals. Never draw random numbers inside a
  dispatcher, or the two towers stop getting the same passengers.
- **Keep the lessons true.** After changing a dispatcher, run `npm run benchmark` and `npm test`. The tests fail when a
  lesson no longer matches what the engine does.
- **The engine stays rendering-free.** `src/simulation.ts` must not touch the DOM or Three.js, so the tests can drive
  it directly.
- **No backend.** The site is static files only; anything that needs a server is out of scope.
- **Plain-language UI.** Say "Average wait" and "Served", not "AWT" or "throughput".
- **No secrets in the repo.** Cloudflare deploys through Workers Builds, so nothing here needs a token.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org): `feat(dispatch): …`, `fix(view): …`, `docs: …`,
`test: …`, `chore: …`. Keep the subject under 72 characters and explain the why in the body.

## Reporting problems

- **Bugs:** open an issue with steps to reproduce, what you expected, and what happened.
- **Security problems:** don't open a public issue; see [SECURITY.md](SECURITY.md).

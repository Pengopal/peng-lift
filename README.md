<div align="center">

<img src="docs/images/logo-card.svg" alt="PengLift" width="320">

**Nine elevator dispatch algorithms, two voxel towers side by side, the same passengers in both. See which one moves a
building fastest.**

<sub><b>Built with</b></sub><br>
[![TypeScript](https://img.shields.io/badge/TypeScript-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Three.js](https://img.shields.io/badge/Three.js-000000?logo=threedotjs&logoColor=white)](https://threejs.org)
[![Vite](https://img.shields.io/badge/Vite-646cff?logo=vite&logoColor=white)](https://vite.dev)
[![Lucide](https://img.shields.io/badge/Lucide-f56565?logo=lucide&logoColor=white)](https://lucide.dev)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-f38020?logo=cloudflareworkers&logoColor=white)](https://workers.cloudflare.com)
[![Node test runner](https://img.shields.io/badge/node:test-5fa04e?logo=nodedotjs&logoColor=white)](https://nodejs.org/api/test.html)
[![Playwright](https://img.shields.io/badge/Playwright-2ead33?logo=playwright&logoColor=white)](https://playwright.dev)

</div>

**Live:** [lift.pengopal.com](https://lift.pengopal.com)

![Nearest Car and Destination Dispatch running side by side on the same mixed traffic](docs/images/simulator.png)

[Compare](docs/images/compare.png) · [Algorithms](docs/images/algorithms.png) · [Phone layout](docs/images/mobile.png)

## The problem

When you press the call button, a dispatcher decides which car comes for you. That choice decides how long everyone
waits, how full the cars run and how far they travel. Buildings use very different rules, and you can't see them, so
it's hard to tell which ones work.

PengLift runs two dispatch algorithms on the same seeded stream of passengers. Each controls its own voxel tower, so
the only thing that differs is the algorithm. Watch the queues build, then compare waits, ride times and travel for all
nine.

## Features

### Two towers, one stream of passengers

- A seeded generator gives both towers the same riders at the same moments, so differences come from dispatch alone.
- Riders walk in, queue at the landing, board through sliding doors, ride and step off at their floor.
- Each tower shows its average wait, how many are waiting and how many have been served.
- Drag to orbit both buildings. Zoom in and drag vertically to pan between floors.

### Nine dispatch algorithms

| Algorithm                | Family       | How it picks a car                                                                       |
| ------------------------ | ------------ | ---------------------------------------------------------------------------------------- |
| Nearest Car              | Basic        | The car closest to the pickup floor; ties go to the lighter queue                        |
| Round Robin              | Basic        | The next car in rotation                                                                 |
| First Come, First Served | Basic        | The next free car takes the oldest call and finishes that trip first                     |
| Collective Control       | Directional  | Cars already heading toward the pickup in the right direction, sweeping before reversing |
| Estimated Arrival        | Predictive   | The quickest projected pickup, counting motion, planned stops and door time              |
| Static Zoning            | Sectoring    | Fixed floor bands, one car per band                                                      |
| Destination Dispatch     | Destination  | Riders choose a destination first; riders sharing a pickup or destination are grouped   |
| Dynamic Zoning           | Sectoring    | Preferred bands, but a neighbour is sent when it would be much faster                    |
| Energy Aware             | Optimization | Weighs the wait against extra travel and rewards sharing a planned stop                  |

Every algorithm has its own page, such as
[/algorithms/nearest-car](https://lift.pengopal.com/algorithms/nearest-car), with:

- a small animated building you can play, pause and step through, showing each car's score and why the winner won
- the exact rule, a worked example, and its advantages, disadvantages and constraints
- the same calls under similar algorithms, and measured waits in four traffic patterns

The animations and numbers come from the simulator's own engine. The **Algorithms** page also covers what apartments,
hotels, offices and malls use, with sources.

### Compare the results

- Six metrics, including average wait, ride time and floors travelled, charted over time for both towers. Hover to
  read any sample.
- A live ranking of all nine algorithms, not just the two on screen.
- Swapping an algorithm keeps the clock and the traffic history, so the comparison stays fair.

### Traffic you control

- Five traffic patterns: mixed, morning rush, evening rush, interfloor and manual calls only.
- Settings for floors, cars, riders per car and arrivals per minute. Speeds of 1×, 2×, 5× and 10×.
- Select **Call elevator**, or click a floor number, to send your own rider. The latest one wears yellow, and each tower
  reports the car it assigned, the wait and the ride time.

### Runs anywhere

Everything runs in the browser, with no server and no account. If WebGL isn't available, a software renderer takes
over. The build also makes `PengLift.html`, a single file that works offline when opened straight from disk.

## How the simulation works

- The engine steps in 100 ms of simulated time. The speed setting only changes how many steps run per second.
- Cars follow a trapezoidal speed profile and finish their current leg before choosing the next stop.
- A stop lasts three seconds, or longer while riders are still getting off and on.
- **Wait** counts riders who have boarded; **ride time** counts finished trips. People still waiting aren't in the
  averages, so a long queue can flatter an average: check the waiting and served totals too.
- Travel is counted in floors. It is a rough proxy for energy, not an estimate of electricity use.
- Charts keep the latest 120 five-second samples, with averages since the start.

The dispatch rules are teaching approximations with illustrative weights. They don't predict how a real installation
performs. For background, see
[Decision-Theoretic Group Elevator Scheduling](https://cdn.aaai.org/ICAPS/2003/ICAPS03-014.pdf) and
[Analysis and comparison of the two sectoring approaches in elevator traffic systems](https://journals.sagepub.com/doi/10.1177/0143624419826869).

## Architecture

```
src/simulation.ts   Engine: seeded arrivals, the nine dispatchers, car motion and metrics (no DOM)
src/model.ts        Voxel geometry for the towers, cars, people and street
src/view.ts         Three.js scene, camera and orbit controls
src/software.ts     Canvas fallback when WebGL is unavailable
src/main.ts         Pages, controls, charts and rankings
src/routes.ts       Every address the site has
src/guide.ts        The Algorithms overview and the page for each algorithm
src/lessons.ts      What each algorithm page says, and the calls its animation shows
src/film.ts         Records a lesson's calls through the engine
src/stage.ts        Draws one moment of a recording as SVG
src/player.ts       Play, pause and step controls
src/benchmark.json  Measured results, written by `npm run benchmark`
scripts/            Builds one HTML file per page, the offline copy and the benchmark
tests/              Engine tests (node:test) and browser tests (Playwright)
```

The engine has no rendering code, so the tests drive it directly. The site is plain static files, served by
Cloudflare Workers.

## Try it in five minutes

You need Node.js 24 or newer.

```bash
git clone https://github.com/Pengopal/peng-lift.git
cd peng-lift
npm ci
npm run dev
```

| Command           | What it does                                                         |
| ----------------- | -------------------------------------------------------------------- |
| `npm run dev`     | Starts the dev server                                                |
| `npm test`        | Runs the engine tests                                                |
| `npm run build`   | Builds the site in `dist/`, plus `dist/PengLift.html` for offline use |
| `npm run test:ui` | Tests the built app at desktop and phone widths (needs Chrome)       |
| `npm run benchmark` | Measures all nine algorithms again after a change to the engine    |
| `npm run deploy`  | Builds and deploys to Cloudflare (needs `wrangler login`)            |

## Deployment

[`wrangler.jsonc`](wrangler.jsonc) serves `dist/` as static assets on Cloudflare Workers at `lift.pengopal.com`;
Cloudflare creates the DNS record and certificate. Cloudflare Workers Builds deploys every push to `main`.

- Each page is its own HTML file. Any other address gets `404.html` with a real 404 status.
- [`public/_headers`](public/_headers) sets the security headers. The content security policy allows only the site's own
  files, with no inline scripts or styles, so use classes or SVG attributes instead of `style="…"`.
- The build writes `sitemap.xml` from `src/routes.ts`, so new pages are listed automatically.
- Redirecting HTTP to HTTPS is a Cloudflare zone setting: **SSL/TLS → Edge Certificates → Always Use HTTPS**.

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

- **Bugs and ideas:** open an issue with steps to reproduce, or the problem you want solved.
- **Security problems:** do not open a public issue; see [SECURITY.md](SECURITY.md).

## Licence

[MIT](LICENSE) © 2026 Pengopal Technologies.

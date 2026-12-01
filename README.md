# CRUDO — v0.3.0 alpha (development)
Historical oil-industry strategy game. This branch is experimental. The stable game remains on [main](https://github.com/zeggafmamine-dot/CRUDO/tree/main) (v0.2.4).

## Run
Node 22.12+ recommended:
```bash
npm ci
npm run dev
npm run test
npm run build
npx playwright install chromium
npm run test:browser
```
For forced WebGL 2 use `?gpu=webgl`. The default renderer prefers WebGPU with its WebGL 2 fallback. Local dev uses localhost; deployed site requires HTTPS for WebGPU. The map is still flat; regional and local 3D terrain/construction are future layers. No Electron yet.
 
## Architecture
See [architecture](docs/ARCHITECTURE.md), [licenses](docs/THIRD_PARTY.md) and [Blender/GLB pipeline](docs/ASSETS.md). Three.js consumes projected, triangulated polygons from D3, with geographic batches and screen-space oil borders. Historical snapshots, field discoveries, country production evidence, eight scenarios, narrative menu, day-by-day clock and 30/90 days/s remain in the new code. DOM labels replace Canvas 2D text. Local save/load stores the current date, scenario, camera, selected location and reserved simulation state fields. Supabase client adapter and draft SQL are available, not deployed. There are no new economic mechanics.

## Validation and release
CI builds only the development branch/PR and uploads an artifact; it does not deploy development to existing Pages. Deployment workflow requires manual dispatch on validated main and Pages configured to GitHub Actions. Do not merge before: green build, tests, real WebGPU and WebGL2 browser checks, historical source availability and parity, real lockfile committed, license audit and RLS tests. Production commercial distribution is blocked by unresolved data rights.

Known limitations: source reconstructions by year, uncertain field dates, offshore assignment by documented country, external source failures, no real measured FPS benchmark yet. Local container lacks npm DNS, but remote [CI 46717893582](https://github.com/zeggafmamine-dot/CRUDO/actions/runs/46717893582) installed dependencies, passed 5 unit tests, TypeScript/Vite build and a Chromium WebGL2 fixture test; npm audit --omit=dev reported 0 vulnerabilities. This does not validate real data access or hardware WebGPU. Lockfile is retained from that run. See docs/DEPENDENCY_LICENSES.md.

## Legacy notes
See [stable README](https://github.com/zeggafmamine-dot/CRUDO/blob/main/README.md) for v0.2.4 and previous versions.

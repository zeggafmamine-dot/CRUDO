# Validation log — 2026-12-01

## Verified commit
[f70dffa](https://github.com/zeggafmamine-dot/CRUDO/commit/f70dffa03012855e8504b8a0f1f8703b69197868) — [GitHub Actions 46718748891](https://github.com/zeggafmamine-dot/CRUDO/actions/runs/46718748891).

- npm ci with actual committed lockfile: success.
- 8/8 unit tests: daily clock 30/90 days/s, pause and transition blocking, historical catalog/scenario chronology, geographic hole/ring grouping, ownership, snapshot round trip and invalid input rejection.
- Strict TypeScript check and Vite production build: success.
- 3/3 Playwright Chromium tests with controlled geographic fixtures: forced WebGL2; automatic fallback with navigator.gpu unavailable; default renderer initialization. Eight scenarios, historical introduction, 1866/1900 dates, oil panel, pause/play, local save/load exercised. Chromium reported default backend WebGL2 (software/SwiftShader), NOT native WebGPU. A screenshot is included in the browser-visual-check artifact; no manual visual review performed.
- Live diagnostic from Node runner: actual Cliopatria 1866 returned 687 compiled polity records; Titusville assigned to United States of America. GEM two sources responded, 8,433 merged records before supplementary giant-field merge. Counts are records, not guaranteed unique fields. This is not a browser CORS or full-world visual test.
- PostgreSQL 16 isolated service: schema applied and RLS tests passed, including owner access, rejected ownership transfer, cross-user reads/deletes, anonymous rejection, catalog write restriction. Supabase auth.uid() stub in a disposable test DB; no hosted Supabase project created or changed. Real Auth/PostgREST and advisors remain pending.
- npm audit --omit=dev: 0 vulnerabilities reported at execution time; not a security guarantee.
- Deployment job skipped intentionally; main remains v0.2.4 at 66c3487. No release approval created.

## Remaining gates
Real WebGPU-capable browser/device, visual parity using actual datasets, cross-browser/mobile and profiling at realistic loads, complete source licensing, dependency notice texts, dedicated Supabase project / actual auth and migration test, persistent asset pipeline, review of all 67 historical snapshots. Regional/local 3D terrain and industrial simulation are planned, not implemented.

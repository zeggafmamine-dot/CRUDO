# Release checklist — v0.3.0

The development branch is not approved for production deployment. Do not create docs/RELEASE_APPROVAL.md until these gates are reviewed and explicitly authorized.

- [x] Single development branch `develop/v0.3.0`; former stable code retained in Git history.
- [x] Pinned dependency lockfile, npm ci, strict TypeScript and Vite build.
- [x] Unit/fixture browser tests and automatic WebGL2 fallback.
- [x] Real 1866 data and GEM availability from runner; isolated RLS SQL tests.
- [ ] Native WebGPU on real GPU and fallback on multiple browsers/devices.
- [ ] Visual parity and interaction on actual historical maps; test every scenario plus representative historical transitions, offshore attribution, actual CORS and missing-data behavior.
- [ ] Profile actual geometry and memory, load larger catalogs/regions; worker/LOD/instancing strategy measured, not assumed.
- [ ] Confirm licenses and notices for all code and datasets; replace ambiguous Cust/OWID data if rights cannot be established. Archive provenance and asset licenses. No paid release until cleared.
- [ ] Dedicated CRUDO Supabase project only: from a dedicated checkout run supabase init, then supabase migration new crudo_initial; copy supabase/drafts/initial.sql to the generated migration, run local supabase start/db reset and test Auth, RLS, PostgREST, advisors. Do not link other projects; no secret keys in Git. SQL already tested in disposable vanilla PostgreSQL.
- [ ] Review save schema and immutable data catalog versioning; actual cloud login/save UI.
- [ ] Explicit owner approval after review. Configure GitHub Pages Source = GitHub Actions for the experimental non-commercial preview (automatic after verification, or manual dispatch with deploy=false). Production release requires manual workflow dispatch on `develop/v0.3.0` with deploy=true and the release approval file; automatic publication to the deleted main branch is retired.

Regional/local terrain, buildings, transport and economic mechanics can be implemented after the world engine is accepted. Electron and Steam are out of scope for this release.

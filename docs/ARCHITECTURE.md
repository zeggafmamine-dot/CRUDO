# CRUDO v0.3.0 — arquitectura de desarrollo

## Auditoría inicial (main, 66c3487fda8df0f467383063107a7c86e5f8bc91)
Inventario completo de 16 archivos de raíz: HTML duplicado (index y tres rutas versionadas), motor Canvas 2D map-v024.js y versiones antiguas, history.js (Cliopatria por instantáneas), oil.js (31 referencias y GEM remoto), oil-coverage.js (619 campos y 102 series nacionales), scenarios-v024.js (8 escenarios), menu-v024.js, README y .nojekyll. No existen paquete npm, TS, tests automatizados, modelos, guardado ni backend. El render, proyección, hit test, tiempo, catálogo y UI viven juntos en map-v024.js. Riesgos: servicios externos, caché de páginas, años de frontera aproximados, nombres de territorios, licencias de datos, ausencia de CI.

## Decisiones
- `develop/v0.3.0` es la única rama y sigue siendo experimental. La antigua `main` se eliminó; su código queda en el historial Git. No Electron ni Steam todavía.
- ESM + Vite + TS. Núcleo de simulación no depende de DOM ni Three. Cada día es una unidad de simulación; el reloj RAF solamente entrega tiempo. Estado versionado serializable, dinero entero en unidades menores. Sin mecánicas económicas nuevas.
- Geografía produce coordenadas proyectadas y polígonos, historia entrega instantáneas, industria entrega registros. UI usa el controlador de transición. Three WebGPURenderer con fallback WebGL2; render mundial ortográfico. Nivel regional/local: capas futuras de terreno y GLB; no se finge que estén implementadas. Contratos y datos separados de objetos GPU. Carga y desecho por región/instantánea, culling de batches, futuro worker para triangulación y LOD.
- Guardado local y remoto a través de SaveRepository. El JSON es la fuente de verdad de cada partida individual; empresas, instalaciones, transacciones y transporte son estructuras de estado; catálogo de países/yacimientos por versión de datos, no consultas por tick. No hay autenticación UI todavía. Esquema SQL de borrador RLS por dueño. No se toca ningún proyecto existente.
- Supabase CLI no disponible en este entorno. Crear migración con supabase migration new crudo_initial en un proyecto nuevo, copiar el borrador y probar aislamiento de usuarios antes de aplicar. Claves publishable solamente.
- El CI remoto resolvió e instaló las dependencias, superó compilación, cinco tests unitarios y una prueba Chromium WebGL2 con datos fixture, y produjo lockfile real; falta reejecutar con npm ci, probar WebGPU físico, datos externos y RLS reales. Revisar licencias transitivas y de datos. No promover la rama hasta cerrar esos controles.

## Implementación alpha.1
Módulos de TypeScript: graphics (Three, GLB), geography (D3, polígonos, índice espacial), history, industry, simulation (reloj y snapshot), scenarios, saves, database, ui, game (orquestación). El estado reserva campos de economía, construcción y transporte; no son sistemas activos. La versión alpha renderiza el nivel mundial mediante ortográfica; los lotes de líneas usan LineSegments2, que representa segmentos instanciados. Los niveles regional y local se incorporarán mediante SceneLayer, sin acoplar la simulación a Three. Aún no se crean tiles ni LOD automáticos ni workers; medir primero.

## Verificación CI 2026-12-01
Ejecución exitosa https://github.com/zeggafmamine-dot/CRUDO/actions/runs/46717893582 sobre 4516aab. 5 tests unitarios, tsc, Vite, 1 prueba E2E Chromium forzando WebGL2 por SwiftShader (no hardware), auditoría npm de producción: 0 vulnerabilidades reportadas. Datos históricos y GEM simulados en la prueba de navegador; el acceso real a los proveedores no se verificó. Se conserva el lockfile exacto obtenido de esa ejecución.

## Current module boundaries
- economy/state, construction/state, transport/state, industry/state: typed state contracts only, no economic or construction mechanics. simulation/state composes these and player progression. Coordinate selection is geographic lon/lat and camera view is projected world coordinates; save schema and catalog version are validated. The catalog version labels the current source configuration, not immutable remote snapshots (pinning real data versions remains required).
- saves/repository is platform-neutral; saves/local is the browser storage adapter. database/supabase provides optional publishable-key CloudSaves adapter; UI uses local storage today. SQL draft includes owned save/profile rows and versioned read-only country/field catalogs. Companies/installations/transactions/progression are serialized in save JSONB, not independent mutable cloud entities.
- GPU fill batches preserve overlap precedence via depth; oil outlines remain black and wide in screen space. Label ordering cached by historical snapshot. Geospatial rings are grouped by containment; test coverage includes holes and territory ownership. 
- See docs/VALIDATION.md for latest CI and live-source results. The actual dependency lockfile is committed, with npm ci verified. RLS tested in disposable PostgreSQL 16, not hosted Supabase. 

## Modularization phase 1 — 3D laboratory
- `graphics/local3d/camera.ts` owns orbit controls, smooth zoom, camera bounds and views; `scene.ts` owns rendering and input coordination. Fixed terrain resolution is unchanged.
- `construction/pipeline-plan.ts` prepares join/bridge choices as a transaction without mutating existing pipes. The scene commits the plan only on success and retains UI reporting and mesh updates. Regression tests cover join, bridge and cancellation.

## Modularization phase 2 — industrial models
- `graphics/local3d/models.ts` is the stable model factory; public exports remain `model`, `setSignal`, `disposeObject`.
- `graphics/local3d/models/` separates wells, storage, pipelines, shared primitives, signals and resource batching/disposal. Geometry, layouts, materials, dimensions and instancing are unchanged.
- Model regression tests construct every building and pipe level without a browser/GPU, validate bounds and indicator transitions, and verify instanced pipeline geometry.

## Modularization phase 3 — selection and building operations
- `graphics/local3d/picking.ts` owns raycasting, terrain precision, selection priority and network snapping. `scene.ts` keeps input orchestration and graphics updates.
- `construction/operations.ts` provides renderer-independent placement, footprint hits, upgrades, connections, operating state and storage draining. Existing spatial rules remain in `sandbox.ts` and `pipes.ts`.
- Unit tests cover blocked placement, connected upgrades, level limits, operating state and draining independently of Three.js.

## Modularization phase 4 — headless industrial simulation
- `simulation/industrial.ts` owns installations, unique IDs, simulation time, readings, construction/operation actions, crossing transactions and the existing single-step construction undo. No Three.js or DOM dependency.
- `advance(days)` allows deterministic headless time progression; `tick(timestamp, suspended)` preserves the existing browser pacing, pause and elapsed-time cap. A snapshot can be copied/restored for independent experiments; the UI continues to retain session entities as before.
- The 3D scene calls simulation actions and synchronizes meshes/indicators only. Stale asynchronous crossing plans are rejected when state changes. Unit tests cover complete industrial loops, snapshots, timing and crossings.
- Terrain still uses the shared map sampler: simultaneous simulations on different terrain maps require future terrain-instance isolation. Persistent save integration and AI training are not part of this phase.

## Optimization phase 5 — flow topology reuse
- `construction/flow-network.ts` caches ordered graph adjacency and numeric segment IDs. Per-tick capacities and flows use reusable Float64Array buffers; pipe geometry is compared before reuse, including in-place coordinate and junction edits.
- `FlowSolver` is persistent per IndustrialSimulation; operating state, stock and pipe levels are recalculated each step without rebuilding unchanged topology. The one-off `simulate` API remains compatible. Allocation order, BFS routing, full-tank overflow, shared bidirectional capacity and zero-time semantics are unchanged.
- Regression tests compare reused vs fresh topology across 200 steps, edits and operating changes. Run `node --experimental-strip-types scripts/benchmark-flow.mjs` for a 2,000-entity / 200-step comparison against fresh topology using the same solver; timing is diagnostic, not a CI pass/fail threshold or GPU FPS measurement.

## Optimization phase 6 — scene-owned graphical resources
- `ModelLibrary` builds and batches each building kind/level template once per scene, then clones the object hierarchy with shared static geometry/materials. Lamp materials and transforms remain private; foundation geometry is shared but scaled to actual terrain.
- Pipe tubes, joints, supports, flanges and connectors reuse geometry by pipe radius and share static materials. Flanges and intermediate connectors are instanced by family; individual pipe selection still resolves the parent entity ID.
- `disposeObject` skips library-owned resources, deduplicates private disposal and disposes InstancedMesh instance buffers. Scene shutdown releases live models before the bounded library. Uncached `model()` remains available for independent models and tests.
- Tests verify all 20 cached building bounds, independent lamp colors, shared pipe resources and independent instance buffers, and disposal ordering. No terrain resolution, quality or gameplay changes. No real GPU FPS or VRAM benchmark yet.

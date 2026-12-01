# CRUDO v0.3.0 — arquitectura de desarrollo

## Auditoría inicial (main, 66c3487fda8df0f467383063107a7c86e5f8bc91)
Inventario completo de 16 archivos de raíz: HTML duplicado (index y tres rutas versionadas), motor Canvas 2D map-v024.js y versiones antiguas, history.js (Cliopatria por instantáneas), oil.js (31 referencias y GEM remoto), oil-coverage.js (619 campos y 102 series nacionales), scenarios-v024.js (8 escenarios), menu-v024.js, README y .nojekyll. No existen paquete npm, TS, tests automatizados, modelos, guardado ni backend. El render, proyección, hit test, tiempo, catálogo y UI viven juntos en map-v024.js. Riesgos: servicios externos, caché de páginas, años de frontera aproximados, nombres de territorios, licencias de datos, ausencia de CI.

## Decisiones
- main sigue siendo estable. develop/v0.3.0 es experimental. No Electron ni Steam todavía.
- ESM + Vite + TS. Núcleo de simulación no depende de DOM ni Three. Cada día es una unidad de simulación; el reloj RAF solamente entrega tiempo. Estado versionado serializable, dinero entero en unidades menores. Sin mecánicas económicas nuevas.
- Geografía produce coordenadas proyectadas y polígonos, historia entrega instantáneas, industria entrega registros. UI usa el controlador de transición. Three WebGPURenderer con fallback WebGL2; render mundial ortográfico. Nivel regional/local: capas futuras de terreno y GLB; no se finge que estén implementadas. Contratos y datos separados de objetos GPU. Carga y desecho por región/instantánea, culling de batches, futuro worker para triangulación y LOD.
- Guardado local y remoto a través de SaveRepository. El JSON es la fuente de verdad de cada partida individual; empresas, instalaciones, transacciones y transporte son estructuras de estado; catálogo de países/yacimientos por versión de datos, no consultas por tick. No hay autenticación UI todavía. Esquema SQL de borrador RLS por dueño. No se toca ningún proyecto existente.
- Supabase CLI no disponible en este entorno. Crear migración con supabase migration new crudo_initial en un proyecto nuevo, copiar el borrador y probar aislamiento de usuarios antes de aplicar. Claves publishable solamente.
- El CI remoto resolvió e instaló las dependencias, superó compilación, cinco tests unitarios y una prueba Chromium WebGL2 con datos fixture, y produjo lockfile real; falta reejecutar con npm ci, probar WebGPU físico, datos externos y RLS reales. Revisar licencias transitivas y de datos. No promover la rama hasta cerrar esos controles.

## Implementación alpha.1
Módulos de TypeScript: graphics (Three, GLB), geography (D3, polígonos, índice espacial), history, industry, simulation (reloj y snapshot), scenarios, saves, database, ui, game (orquestación). El estado reserva campos de economía, construcción y transporte; no son sistemas activos. La versión alpha renderiza el nivel mundial mediante ortográfica; los lotes de líneas usan LineSegments2, que representa segmentos instanciados. Los niveles regional y local se incorporarán mediante SceneLayer, sin acoplar la simulación a Three. Aún no se crean tiles ni LOD automáticos ni workers; medir primero.

## Verificación CI 2026-12-01
Ejecución exitosa https://github.com/zeggafmamine-dot/CRUDO/actions/runs/46717893582 sobre 4516aab. 5 tests unitarios, tsc, Vite, 1 prueba E2E Chromium forzando WebGL2 por SwiftShader (no hardware), auditoría npm de producción: 0 vulnerabilidades reportadas. Datos históricos y GEM simulados en la prueba de navegador; el acceso real a los proveedores no se verificó. Se conserva el lockfile exacto obtenido de esa ejecución.

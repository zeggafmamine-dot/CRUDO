# CRUDO — v0.3.0 alpha (development)
Historical oil-industry strategy game. The sole branch, `develop/v0.3.0`, contains the current experimental 3D game. The former 2D versions remain available in Git history.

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
For forced WebGL 2 use `?gpu=webgl`. The default renderer prefers WebGPU with its WebGL 2 fallback. Local dev uses localhost; deployed site requires HTTPS for WebGPU. The historical world map is flat; the separate 3D industrial laboratory is playable from the main menu. No Electron yet.
 
## Architecture
See [architecture](docs/ARCHITECTURE.md), [licenses](docs/THIRD_PARTY.md) and [Blender/GLB pipeline](docs/ASSETS.md). Three.js consumes projected, triangulated polygons from D3, with geographic batches and screen-space oil borders. Historical snapshots, field discoveries, country production evidence, eight scenarios, narrative menu, day-by-day clock and 30/90 days/s remain in the new code. DOM labels replace Canvas 2D text. Local save/load stores the current date, scenario, camera, selected location and reserved simulation state fields. Supabase client adapter and draft SQL (saves, profiles, country/field catalogs) are available. RLS passed isolated PostgreSQL tests; no hosted project has been configured. There are no new economic mechanics.

## Validation and release
CI builds and verifies the sole development branch and uploads an artifact. Automatic publication to the deleted `main` branch is retired. The experimental non-commercial preview deploys after successful verification on pushes to `develop/v0.3.0` or manual runs with deploy=false, provided Pages Source is GitHub Actions. Its address is https://zeggafmamine-dot.github.io/CRUDO/ . A production release (deploy=true) still requires docs/RELEASE_APPROVAL.md and completion of the [release checklist](docs/RELEASE_CHECKLIST.md), including real GPU, visual parity and licensing. Production commercial distribution is blocked by unresolved data rights.

Known limitations: source reconstructions by year, uncertain field dates, offshore assignment by documented country, external source failures, no real measured FPS benchmark yet. Latest verified implementation: [CI 46718748891](https://github.com/zeggafmamine-dot/CRUDO/actions/runs/46718748891). See [validation log](docs/VALIDATION.md) for precise evidence and limitations. The lockfile is committed; use npm ci.

## Legacy notes
Legacy standalone HTML/JavaScript versions were removed from the working tree; consult [Git history](https://github.com/zeggafmamine-dot/CRUDO/commit/66c3487fda8df0f467383063107a7c86e5f8bc91) for v0.2.4. Preview URLs below are historical and may no longer be accessible.

## Laboratorio industrial 3D
Desde el menú principal: Modo desarrollo 3D. Terreno plano de 192×192 m, cuadrícula 4 m. Pozos de torre, depósitos cilíndricos y tuberías de dos clics. Cámara orbital, borrado y deshacer la última construcción. Las construcciones se conservan al volver al menú durante la sesión, no tras recargar. Modo independiente del calendario y de las partidas históricas. Modelos procedurales originales (sin recursos externos); no simula flujo de petróleo, costes ni producción. WebGPU preferente con fallback WebGL2; pruebas automáticas en Chromium.

Validación del laboratorio: [CI 46721298898](https://github.com/zeggafmamine-dot/CRUDO/actions/runs/46721298898), compilación y prueba interactiva de navegador superadas. Vista previa independiente: https://zeggafmamine-dot.github.io/CRUDO/preview/v0.3.0-3d/ (evaluación no comercial; despliegue pendiente de comprobar).

### Terreno ampliado
Mapa procedural de 1024×1024 m (64 regiones de 128 m), relieve de colinas, colores de vegetación/tierra/roca según altura, cuadrícula 4 m oculta por defecto y conmutable. Selección por intersección con malla real, cimientos nivelados y tuberías ajustadas al perfil; edificios rechazados si pendiente excesiva. Cámara ampliada. Sin datos externos.

Validación del terreno ampliado: [CI 46722608691](https://github.com/zeggafmamine-dot/CRUDO/actions/runs/46722608691), compilación y prueba interactiva de navegador superadas. Vista previa independiente: https://zeggafmamine-dot.github.io/CRUDO/preview/v0.3.0-terrain/ (evaluación no comercial).

### Paisaje natural 2 km
Terreno sintético original de 2048×2048 m (4,19 km²), resolución de 4 m y 64 teselas de 256 m. Valle sinuoso, cordilleras asimétricas, ruido multiescala con deformación de dominio y crestas, color según humedad estimada, pendiente y altura, textura procedural de detalle y normales continuas. No es un mapa topográfico real ni simula erosión física. Vista general y cámara local; cuadrícula opcional, cimientos y tuberías siguen la superficie. Sin nuevas dependencias ni recursos externos.

Validación: https://github.com/zeggafmamine-dot/CRUDO/actions/runs/46723680363. Publicación de prueba independiente, condicionada al CI correcto: https://zeggafmamine-dot.github.io/CRUDO/preview/v0.3.0-landscape/ .

### Paisaje 6 km
Mapa 6144×6144 m (37,75 km²), 144 regiones de 512 m, resolución visual y cuadrícula visible fijas de 8 m, sin LOD dinámico ni reconstrucción de geometría al acercar, alejar o desplazar la cámara. Se conserva la cuadrícula lógica y función de altura de 4 m para cimientos y tuberías; el clic de construcción conserva el raycast preciso. Render bajo demanda cuando la cámara o escena cambia y descarte de regiones por frustum. El rendimiento en hardware real requiere revisión visual. Modo histórico intacto.

Validación: https://github.com/zeggafmamine-dot/CRUDO/actions/runs/46724973448. Vista previa tras CI correcto: https://zeggafmamine-dot.github.io/CRUDO/preview/v0.3.0-large/ .

### Selector de mapas 3D
Modo desarrollo 3D → Oil Creek (Pensilvania) o McCamey (Texas). Ambos 3072 × 3072 m, elevación geográfica USGS/Mapzen, materiales 3DTexel CC0 y colores procedurales, sin imágenes aéreas. Las instalaciones de cada mapa se conservan de forma independiente durante la sesión. Si falla el DEM se muestra terreno sintético identificado; si falla la textura se mantiene detalle procedural. Véase docs/ASSETS.md.

### Mapas reducidos
Ambos mapas conservan sus centros, altura y materiales; se reduce el ancho y largo al 50% (3.072 × 3.072 m, 9,44 km²), con 36 regiones de 512 m en vez de 144. Resolución visual fija de 8 m y construcción de 4 m. Cámara general adaptada a la nueva extensión.

### Zoom suave del laboratorio 3D
La rueda modifica una distancia objetivo logarítmica; la cámara se aproxima gradualmente con velocidad limitada. Se evitan raycasts de construcción al arrastrar o durante el zoom y se limita el DPR a 1,5 en pantallas de alta densidad, sin variar resolución al acercar/alejar. No se modifican mapas ni escala de edificios. Rendimiento pendiente de medida en GPU real.

### Tercer mapa: Santa Paula, California
Zona petrolífera montañosa, 3.072 × 3.072 m, barrancos y pendientes pronunciadas, textura Rock With Lichen CC0. Relieve geográfico si está disponible; alternativa sintética de montaña identificada. Construcciones independientes y mismas herramientas. El selector contiene cuatro mapas y mantiene el zoom suavizado.

### 20 modelos de construcción
Pozo y Almacén disponen de diez niveles cada uno, elegibles directamente antes de colocar. Modelos 3D originales, desde cabezal y tanque hasta campo de pozos y macroparque de tanques; huellas rectangulares crecientes, comprobación de solapes y pendiente, contorno de colocación. No refinerías ni fábricas. El nivel es visual, sin producción ni costes todavía.

### Operación y caudal (laboratorio 3D)
Los 20 edificios tienen tres luces físicas y se pueden parar/arrancar en Gestionar instalaciones. Los pozos tienen un caudal nominal, los depósitos tienen inventario y capacidad, y las tuberías cinco diámetros/caudales seleccionables y modificables. Simulación de red simplificada en ambos sentidos, con capacidad compartida por tramo y asignación por orden de construcción; los cruces no conectan si no comparten extremos. El exceso bloquea la extracción y no se añade a depósitos llenos. Verde en marcha; rojo parado; amarillo pozo limitado o depósito lleno con demanda adicional de entrada. Ocho segundos reales equivalen a un día simulado, sin progreso fuera del mapa. Cifras de diseño ajustables, no cálculos de ingeniería ni economía. Los indicadores no emiten luces dinámicas y la simulación se actualiza dos veces por segundo.

### Laboratorio jugable: mejoras y red
Gestionar o Navegar permite seleccionar instalaciones y mejorarlas un nivel si cabe su nueva huella y no invade terreno o tuberías ajenas. Conserva estado, inventario y nodos de conexión. El modo de desarrollo permite pausar, acelerar ×4 y retirar crudo para repetir ensayos. Las tuberías admiten extremos en edificios, terreno o tramos existentes; un cruce interior abre un diálogo de unión (nodo compartido con caudal por segmento) o puente (sin conexión hidráulica, elevación vertical y descenso). No se permite superposición colineal, atravesar edificios ajenos ni unir sobre un puente elevado. Los cruces próximos incompatibles se rechazan. La geometría usa entrada hasta borde de plataforma, colectores lógicos en el centro y reserva de gálibo para los cinco tamaños. No economía ni guardado persistente todavía.

### Cuarto mapa: Balakhani (Bakú)
Zona de extracción histórica de Azerbaiyán, 3.072 × 3.072 m. DEM Mapzen/AWS Terrarium descargado al directorio público durante la compilación, con alternativa remota y relieve sintético claramente identificado. Materiales áridos Poly Haven CC0. Mismas herramientas y construcciones independientes.

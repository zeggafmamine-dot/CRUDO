# CRUDO — mapa político 2D
Reinicio del proyecto. El motor 3D y sus archivos se eliminan de la rama principal; el historial Git se conserva.
- Mapa mundial plano rectangular, proyección equirectangular (no conserva áreas).
- Países y fronteras nacionales, divisiones administrativas generalizadas de Natural Earth y estados de EE. UU. con datos US Census.
- Colores planos para grandes regiones físicas, sin elevaciones, sombras ni texturas.
- Zoom entre 1× y 8×, orientado a escala estatal/regional, no a ciudades.
- Canvas 2D: geometría Path2D precalculada, dos imágenes de mapa reutilizables durante la navegación y render vectorial nítido al detenerse. Sin teselas, WebGL, tokens ni cuentas.
- Selección de países y estados de EE. UU. No hay ciudades, edificios, carreteras ni simulación.
- Los nombres proceden de las fuentes y pueden estar en inglés. Las fronteras reflejan los criterios de las fuentes y no una posición política; la cobertura de divisiones regionales y físicas es parcial y generalizada.
- Dependencias y datos externos con versiones fijadas (D3, TopoJSON, World Atlas, US Atlas y Natural Earth v5.1.2). Si una fuente opcional falla, el mapa nacional permanece operativo.
 
## Probar
https://zeggafmamine-dot.github.io/CRUDO/?v=2d-0.1.4

## Fuentes
https://www.naturalearthdata.com/
https://github.com/topojson/world-atlas
https://github.com/topojson/us-atlas

## Rendimiento v0.1.1
- Una actualización gráfica como máximo por requestAnimationFrame.
- Durante zoom y arrastre se reutilizan imágenes de hasta 3200 × 1600 píxeles, recortadas a la ventana visible. La memoria máxima teórica de ambos buffers RGBA es aproximadamente 39 MiB.
- Al detenerse se dibujan vectores a resolución de pantalla, con descarte por límites y etiquetas sin solapamiento, máximo 90.
- Selección mediante Path2D; indicador de FPS de renderizado durante navegación, no una medición global de GPU.
- Las fuentes de datos y el zoom máximo 8× no cambian. Las imágenes se preparan localmente, no son teselas descargadas.

Pruebas: sintaxis JavaScript revisada. Ejecución visual y rendimiento pendientes de comprobación en navegador.

## Calendario histórico v0.1.3
- Sustituye las diez instantáneas por intervalos diarios de validez de CShapes 2.0 (1886–2019); juego 1900–2019.
- Fuente: Schvitz, Rüegger, Girardin, Cederman, Weidmann y Gleditsch (2022), Mapping the International System, 1886–2019, https://doi.org/10.1177/00220027211013563 . Datos CC BY-NC-SA 4.0, https://creativecommons.org/licenses/by-nc-sa/4.0/ . Solo prototipo no comercial; para vender el juego será necesario permiso o fuente alternativa. No representa todos los frentes militares ni disputas.
- El navegador intenta cargar data/cshapes.geojson (opcional, no incluido) o la colección OGC API pública https://demo.ldproxy.net/cshapes/collections/boundary/items . La colección documenta intervalos gwsdate/gwedate. Se verifica paginación y se indexan inicios y fin + 1 día. No se inventan transiciones. Si no responde, se conserva mapa moderno claramente indicado y se permite reintentar.
- La fecha puede elegirse al día; el reloj atraviesa cada transición incluso a velocidad rápida. Solo se recalcula el mapa cuando cambia el conjunto de fronteras; se reutilizan geometrías Path2D por registro. No se descargan mapas cada año.
- Se siguen ocultando las divisiones administrativas modernas en la vista histórica.
- API CrudoCalendar.setDate(fecha ISO), setYear(año), getDate(), getYear(), getBorderDate(), pause(); evento crudo:year con date, year, borderDate y bordersChanged.
- Pruebas unitarias sintéticas: transición 02/10–03/10, búsqueda de período y año bisiesto. No se pudo comprobar respuesta GeoJSON/CORS ni ejecución del navegador en el entorno de desarrollo.

## Corrección v0.1.4
El calendario funciona independientemente de las descargas. Se intenta CShapes local, GeoJSON oficial de ETH y API OGC, en ese orden. Si fallan, se intenta un catálogo de mapas históricos aproximados de Historical Basemaps (GPL-3.0). La interfaz distingue mapas exactos según CShapes, aproximados por año y el mapa moderno provisional. No se inventan fronteras. Se admite importar manualmente el GeoJSON oficial desde https://icr.ethz.ch/data/cshapes/CShapes-2.0.geojson. El reloj espera las transiciones solo cuando una fuente histórica ya está activa. Pendiente verificar CORS y renderizado real. No se incluye el dataset en el repositorio.

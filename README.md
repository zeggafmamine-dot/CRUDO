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
https://zeggafmamine-dot.github.io/CRUDO/?v=2d-0.1.1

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

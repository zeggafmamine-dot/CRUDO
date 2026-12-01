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
https://zeggafmamine-dot.github.io/CRUDO/?v=2d-0.1.5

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


## CRUDO v0.1.5 — Inicio 1859
- Inicio mundial: 1 de enero de 1859. Fin del calendario: 31 de diciembre de 2024 (último año de la fuente).
- 74 mapas históricos disponibles, años: 1859, 1860, 1861, 1862, 1863, 1864, 1865, 1866, 1868, 1870, 1871, 1873, 1877, 1880, 1885, 1890, 1895, 1898, 1900, 1905, 1908, 1911, 1912, 1913, 1914, 1915, 1916, 1917, 1918, 1919, 1920, 1922, 1924, 1926, 1927, 1928, 1929, 1930, 1932, 1936, 1938, 1939, 1940, 1941, 1942, 1943, 1944, 1945, 1946, 1947, 1948, 1949, 1950, 1953, 1956, 1958, 1960, 1961, 1963, 1967, 1969, 1973, 1976, 1979, 1983, 1987, 1990, 1991, 1992, 1996, 2000, 2006, 2014, 2024. La fuente registra 713 polígonos (todos los tipos) en 1859; CRUDO muestra únicamente los de tipo POLITY. Entre años disponibles se conserva el último mapa, no se afirma exactitud diaria.
- Fuente: Bennett et al. (2025), Cliopatria, Scientific Data, https://doi.org/10.1038/s41597-025-04516-9 ; versión alineada 1.2 de GIS Center, UC Merced Library (2026), https://github.com/ucmerced-giscenter/cliopatria . CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ . Geometría simplificada para el juego. Catálogo comprobado con data/manifest.json del proveedor.
- Consultas anónimas por año al servicio ArcGIS documentado por el proveedor; paginación de 200 registros y validación de IDs, año y recuento. Caché de tres años y precarga del siguiente. Archivos locales opcionales data/cliopatria/{year}.geojson con todos los registros del año. No hay mapas locales incluidos.
- La base física moderna se usa sin fronteras modernas; las áreas sin entidad registrada quedan neutras. No se incluyen estados actuales de EE. UU. como fronteras históricas. Las fuentes pueden omitir o aproximar territorios.
- El calendario espera el primer mapa y las transiciones descargadas; si falla, muestra error y permite reintentar. No se simulan cambios ficticios.
- Pruebas de sintaxis y lógica de calendario superadas. Pendiente comprobar respuesta real del servicio y renderizado en navegador.

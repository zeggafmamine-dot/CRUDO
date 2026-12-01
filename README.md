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
https://zeggafmamine-dot.github.io/CRUDO/?v=2d-0.2.2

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


## CRUDO v0.1.6 — Inicio 1866
- Inicio mundial: 1 de enero de 1866. Fin del calendario: 31 de diciembre de 2024 (último año de la fuente).
- 67 mapas históricos disponibles, años: 1866, 1868, 1870, 1871, 1873, 1877, 1880, 1885, 1890, 1895, 1898, 1900, 1905, 1908, 1911, 1912, 1913, 1914, 1915, 1916, 1917, 1918, 1919, 1920, 1922, 1924, 1926, 1927, 1928, 1929, 1930, 1932, 1936, 1938, 1939, 1940, 1941, 1942, 1943, 1944, 1945, 1946, 1947, 1948, 1949, 1950, 1953, 1956, 1958, 1960, 1961, 1963, 1967, 1969, 1973, 1976, 1979, 1983, 1987, 1990, 1991, 1992, 1996, 2000, 2006, 2014, 2024. La fuente registra 700 polígonos (todos los tipos) en 1866; CRUDO muestra únicamente los de tipo POLITY. Entre años disponibles se conserva el último mapa, no se afirma exactitud diaria.
- Fuente: Bennett et al. (2025), Cliopatria, Scientific Data, https://doi.org/10.1038/s41597-025-04516-9 ; versión alineada 1.2 de GIS Center, UC Merced Library (2026), https://github.com/ucmerced-giscenter/cliopatria . CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ . Geometría simplificada para el juego. Catálogo comprobado con data/manifest.json del proveedor.
- Consultas anónimas por año al servicio ArcGIS documentado por el proveedor; paginación de 200 registros y validación de IDs, año y recuento. Caché de tres años y precarga del siguiente. Archivos locales opcionales data/cliopatria/{year}.geojson con todos los registros del año. No hay mapas locales incluidos.
- La base física moderna se usa sin fronteras modernas; las áreas sin entidad registrada quedan neutras. No se incluyen estados actuales de EE. UU. como fronteras históricas. Las fuentes pueden omitir o aproximar territorios.
- El calendario espera el primer mapa y las transiciones descargadas; si falla, muestra error y permite reintentar. No se simulan cambios ficticios.
- Pruebas de sintaxis y lógica de calendario superadas. Pendiente comprobar respuesta real del servicio y renderizado en navegador.

## v0.1.7 — Yacimientos petrolíferos
- 31 referencias históricas iniciales, coordenadas aproximadas de la zona y fechas documentadas cuando disponibles. Yenangyaung está documentado antes de 1866, sin año exacto. No son un inventario completo ni pozos individuales.
- Capa mundial suplementaria a partir de Global Energy Monitor, Global Oil and Gas Extraction Tracker (GOGET), CC BY 4.0, datos interinos públicos consultados 2026-12-01: https://github.com/GlobalEnergyMonitor/goit-ggit-interim-maps . Se consultan los dos GeoJSON de puntos y áreas documentados en trackers/goget/config.js; se conservan campos con petróleo/condensado (incluidos mixtos, no solo gas), y los polígonos se reducen a un centro aproximado de su mayor anillo. La fuente puede cambiar; no se ha descargado ni verificado su catálogo completo en el entorno de desarrollo.
- Vista histórica por defecto: aparecen a partir del descubrimiento o inicio documentado. Sin fecha no aparecen hasta elegir Todos los registrados. El color oscuro indica que la producción comenzó en el pasado, NO que siga activa; no se inventan años de cierre. Estado de GEM es contemporáneo, mostrado separadamente. No se asigna capacidad ni reservas ficticias.
- Agrupación espacial de puntos en píxeles de pantalla; se conservan todos los elementos del grupo, seleccionables. Sin modificación de fronteras, reloj o zoom. Se filtra por año solo cuando cambia el año o modo. Si falla el proveedor, los 31 registros locales permanecen y se puede reintentar.
- Pruebas sintéticas: filtro de combustible y fecha, Ghawar antes y después de descubrimiento, catálogo inicial y sintaxis. Pendiente comprobar renderizado y descargas reales en navegador.

## v0.1.8 — Fronteras petrolíferas
- Se eliminan todos los marcadores visibles y el modo de ver descubrimientos futuros. Una frontera negra de 2,8 px señala un territorio con al menos un descubrimiento registrado hasta el año de juego. Se agrupan las partes de una entidad por su nombre en la reconstrucción de Cliopatria; los registros sin nombre se mantienen separados. El color de relleno no cambia salvo el resaltado de selección.
- Asignación por coordenadas proyectadas y punto dentro de polígonos (no por país moderno de GEM). Índice espacial, caché de asignaciones por mapa y catálogo, recálculo cuando cambia el año o las fronteras. En solapamientos se usa el territorio superior en el orden de dibujo. Al cambiar las fronteras se conserva la posición geográfica seleccionada, si sigue dentro de un territorio.
- La lista del territorio muestra solamente descubrimientos conocidos hasta ese año, con fecha de descubrimiento y producción ya iniciada si se conocen. Los datos no fechados se excluyen. No se muestran fechas futuras ni el estado contemporáneo de GEM en años antiguos. Los campos marítimos sin polígono político y los puntos fuera de polígonos quedan sin asignar; se muestra su número, sin inventar soberanía marítima histórica. La asignación depende de la precisión de las fuentes y puede contener errores cerca de fronteras.
- Se mantiene la caché gráfica original, con las fronteras petrolíferas como una capa vectorial separada (no se recalcula la asignación al mover la cámara). No se altera el calendario ni se añade producción simulada.

## v0.1.9 — Cobertura de países petroleros
- Incluye localmente 619 registros de campos gigantes con petróleo (55 denominaciones geográficas, incluidos registros compartidos), extraídos de la fuente de Cust, Mihalyi y Rivera-Ballesteros (https://jamescust.com/data/ ; https://github.com/alexis-ribal/giant-oil-and-gas-field-discoveries/blob/master/giant_fields_2018.csv, blob 513e95f200aba0f755682cb0afa9c8e723fb318c). Campos de gas exclusivos excluidos. Solo datos factuales: nombre, coordenadas aproximadas, año, país y localización. Se mantienen los 31 registros originales y se complementan con GEM si responde. Posibles duplicados de nombres alternativos.
- Añade localmente 102 códigos nacionales con primera observación anual positiva de producción petrolífera en la serie histórica 1900–2024 de OWID (Energy Institute, Etemad & Luciani y EIA), https://ourworldindata.org/grapher/oil-production-by-country ; instantánea CSV pública de https://github.com/eamironenko/World-Oil-Production-PowerBI, blob 5dd56be5006f606fe030a1674588b9bff83bcc52. No se copian volúmenes; primera observación positiva no equivale a fecha real de primer descubrimiento o inicio de producción. La definición de petróleo de la serie incluye otros líquidos según la fuente. El conjunto no asegura exhaustividad universal. 
- Una frontera se engrosa si hay descubrimiento de campo o evidencia nacional de producción ya registrada. No se inventan zonas si solo hay evidencia nacional. La asignación geográfica histórica mantiene prioridad; cuando no hay polígono en el punto, se usa el país documentado solo si coincide de forma única con una entidad histórica presente. Los campos marítimos sin coincidencia y las entidades sin correspondencia quedan sin asignar. Se etiqueta la atribución por país, no una delimitación marítima precisa. No se asigna a un país moderno inexistente en la época.
- Catálogos locales independientes de GEM; no hay puntos visibles. Se conserva el calendario de 1866, el zoom y el rendimiento. Pruebas de sintaxis y recuentos realizadas; ejecución y cobertura visual aún sin verificar.

## v0.2.0 — Industrial Gold
- Rediseño visual: interfaz carbón y acero, botones de latón, tipografía de fecha monoespaciada, logotipo con torre petrolífera en SVG integrado, paneles con bordes dorados.
- Mapa de paleta mineral (mar acero oscuro, tierras arena y latón, desiertos oro apagado, montañas piedra, llanuras oliva). Leyenda sincronizada. Fronteras petrolíferas negras de 3 px y selección dorada.
- CSS simplificado y adaptable a pantallas pequeñas. Sin fuentes remotas, imágenes ni nuevas dependencias. Se conservan calendario, datos históricos y funciones del mapa. Verificada sintaxis y correspondencia de IDs; comprobación visual en navegador pendiente.

## v0.2.1 — Reloj compacto
- Se retira la barra superior del calendario. Fecha y tres botones (pausa, normal, rápido) en la esquina inferior derecha; ficha petrolífera encima, estado de fronteras y reintento en el pie.
- Normal: 30 días/s (mes de juego de 30 días); rápido: 90 días/s. Acumulador de tiempo monotónico con requestAnimationFrame; cada día individual actualiza el calendario y emite crudo:year. No se saltan días en modo rápido. Se conserva la duración real de los meses del calendario gregoriano. No se acumula tiempo con la pestaña oculta ni durante una descarga de fronteras. Pausado al iniciar y al llegar al límite; se detiene ante un error de mapas.
- Pruebas sintéticas: 30 y 90 avances diarios por segundo, pausa, espera de descarga, sintaxis y correspondencia de IDs. Pendiente comprobación visual en navegador.

## v0.2.2 — Publicación de reloj compacto
Mismo reloj de v0.2.1 con página alternativa crudo-v022.html y script map-v022.js de nombre único para evitar confusión con archivos antiguos en caché. Se añade .nojekyll para publicación estática. La publicación efectiva en GitHub Pages depende de la configuración y del despliegue del repositorio.

## v0.2.3 — Menú de inicio
- Se elimina la cabecera del mapa y se traslada el logotipo original a un menú de inicio a pantalla completa con el estilo Industrial Gold.
- Nueva partida inicia en 1866. Menú pequeño sobre el mapa (o Escape) pausa el reloj y permite continuar la sesión o reiniciar con confirmación. No hay guardado persistente todavía.
- Controles de zoom, Mundo y EE. UU. conservados como botones flotantes pequeños. Reloj compacto sin cambios. Se bloquea la interacción con el mapa mientras el menú está abierto. Sin nuevas dependencias.
- Archivos de entrada index.html, crudo-v022.html y crudo-v023.html actualizados; scripts versionados. Sintaxis e IDs verificados, despliegue y comprobación visual pendientes.

## v0.2.4 — Escenarios históricos
- Ocho escenarios: 1866-01-01 Los pioneros del oro negro; 1900-01-01 La era de los monopolios; 1919-01-01 El petróleo después de la Gran Guerra; 1930-01-01 La gran depresión; 1950-01-01 El auge de la posguerra; 1973-11-01 La crisis del petróleo; 1992-01-01 Un mundo sin la URSS; 2006-01-01 La carrera por la energía. Todos tienen reconstrucción del año inicial en Cliopatria. Nueva partida abre el selector; elegir un escenario reinicia la sesión y presenta una introducción sobre el mapa, con reloj pausado. Las fronteras y descubrimientos se sincronizan con la fecha. Se mantienen los ritmos de 30/90 días por segundo. El juego no desbloquea todavía una economía o tecnologías diferentes por escenario.
- Introducciones redactadas a partir de contexto histórico general y cronologías de Library of Congress (https://guides.loc.gov/oil-and-gas-industry/history), EIA (https://www.eia.gov/kids/history-of-energy/timelines/oil-petroleum.php) y American Oil & Gas Historical Society (https://aoghs.org/oil-almanac/chronology-of-u-s-petroleum-history/). Drake perforó en agosto de 1859, unos seis años antes de enero de 1866.
- Comprobadas las fechas iniciales con el catálogo, sintaxis y correspondencia de IDs. Pendiente comprobar despliegue y funcionamiento visual en navegador.

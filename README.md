# CRUDO — Earth Engine

Prototipo v0.2.3 del motor gráfico de CRUDO, simulador de la industria petrolera.

## Ejecutar en Windows

Instala Git y Python 3 si no los tienes. Abre PowerShell:

```powershell
git clone https://github.com/zeggafmamine-dot/CRUDO.git
cd CRUDO
py -m http.server 8000
```

Abre http://localhost:8000 en Chrome o Edge. También puedes descargar el ZIP desde GitHub (Code > Download ZIP), extraerlo y ejecutar el servidor desde esa carpeta. Requiere Internet para descargar CesiumJS desde jsDelivr y un navegador compatible con WebGL.

## Motor gráfico

- CesiumJS 1.127.0, fijado por versión.
- Elipsoide WGS84 a escala física 1:1, coordenadas en grados y alturas en metros.
- Mapa de baja resolución Natural Earth II incluido en CesiumJS.
- Cámara orbital, zoom continuo, inclinación, cuatro accesos de escala y selección geográfica.
- Visualización bajo demanda y niveles de detalle del motor.
- Sin dependencias npm ni compilación en esta primera prueba.

## Relieve HD progresivo (v0.2.3)

Activado automáticamente, sin token Cesium ion. El módulo `terrain.js` usa datos de elevación Terrarium (Mapzen / AWS Terrain Tiles), con resolución máxima de geometría zoom 12 (unos 38 m por píxel en el ecuador) y cartografía sombreada hasta zoom 13 (unos 19 m por píxel). La resolución real de las fuentes puede ser inferior. Interpolación bilineal, cuadrículas de 33 × 33 y factor vertical 0,85. Las elevaciones negativas se limitan a cero; los polos más allá de ±85° se aproximan. Natural Earth II queda debajo de la cartografía sombreada generada con las elevaciones. La clasificación agua/tierra por altura es aproximada y puede confundir depresiones terrestres. El botón Ver relieve de los Alpes permite inspeccionar la geometría con cámara inclinada; la carga de sectores se muestra en el panel. El sombreado se procesa en un Web Worker cuando está disponible, con caché compartida de elevaciones, máximo de diez descargas simultáneas y detalle adaptativo durante el movimiento de cámara. 

### Fluidez y caché (v0.2.3)

- Prioridad de descargas en función de la cámara; no se cancelan las descargas ya iniciadas.
- Máximo de seis descargas durante movimiento y diez en reposo; las solicitudes pendientes se reordenan.
- Caché persistente Cache Storage de hasta aproximadamente 768 PNG, con limpieza periódica, además de 256 sectores decodificados en memoria. Depende de la disponibilidad y cuota del navegador.
- Hasta dos Web Workers para decodificar y sombrear, con fallback en el hilo principal si no están disponibles.
- Interpolación con menos proyecciones y asignaciones; panel actualizado como máximo cuatro veces por segundo durante el renderizado.
- Tres modos gráficos: Automática, Fluidez y Alta definición. Se reduce temporalmente la resolución de renderizado y el nivel de detalle mientras se navega. Los límites de resolución geográfica no cambian.
- Indicador de FPS estimados durante el movimiento e impactos de caché persistente frente a solicitudes de red de esta sesión. El contador de caché no incluye los impactos de memoria.

El relieve está simplificado y no es apto para cálculos de ingeniería. El rendimiento real depende del equipo y de la conexión; no se ha medido aún en un navegador.

Si no responde el proveedor de elevaciones, el motor usa datos más gruesos o el elipsoide plano, con aviso en la interfaz.

Fuentes y atribuciones: https://github.com/tilezen/joerd/blob/master/docs/attribution.md
Registro de datos: https://registry.opendata.aws/terrain-tiles/

## Versión online

https://zeggafmamine-dot.github.io/CRUDO/

## Controles

Arrastra para girar, rueda para acercar, botón central y arrastre para inclinar. Haz clic sobre el globo para seleccionar un lugar. Los accesos Continente, Región y Local centran la selección, o el centro de la cámara si no hay selección. N orienta la vista al norte.

## Arquitectura futura

1. Separar visualización y simulación económica en módulos TypeScript.
2. Añadir límites políticos y ciudades con datos licenciados.
3. Generar sectores locales y modelos industriales según niveles de detalle, usando coordenadas geográficas persistentes.
4. Incorporar herramientas de construcción y parcelas.
5. Elegir proveedores de datos compatibles con el lanzamiento comercial y sus costes.

Esta versión no incluye todavía edificios, carreteras, economía ni guardado. Los mapas actuales son referencias modernas, no reconstrucciones históricas.

Documentación: https://cesium.com/learn/cesiumjs-learn/cesiumjs-quickstart/

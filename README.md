# CRUDO — Earth Engine

Prototipo v0.2.0 del motor gráfico de CRUDO, simulador de la industria petrolera.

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

## Relieve suave (v0.2)

Activado automáticamente, sin token Cesium ion. El módulo `terrain.js` usa datos de elevación Terrarium (Mapzen / AWS Terrain Tiles), con resolución máxima de fuente zoom 4 (unos 9,8 km por píxel en el ecuador). Interpolación bilineal, cuadrículas de 33 × 33 y factor vertical 0,65. Las elevaciones negativas se limitan a cero; los polos más allá de ±85° se aproximan. El mapa base Natural Earth II no cambia. El relieve está simplificado y no es apto para cálculos de ingeniería.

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

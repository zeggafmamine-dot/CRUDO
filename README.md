# CRUDO — Earth Engine

Prototipo v0.1.0 del motor gráfico de CRUDO, simulador de la industria petrolera.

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

## Relieve e imágenes de detalle (opcional)

Crea una cuenta en https://ion.cesium.com/ y un token de acceso de lectura restringido a los orígenes y recursos necesarios. Abre el panel de detalle e introduce el token. Se mantiene únicamente en memoria durante la sesión. No uses tokens con permisos de escritura ni los publiques en GitHub.

La prueba solicita Cesium World Terrain y el recurso de imagen ion 2. Su disponibilidad y derechos de uso dependen de la cuenta y de las condiciones del proveedor. El mapa básico no requiere token ion, pero sí conexión al CDN. Sin terreno adicional, la superficie es un elipsoide y las imágenes se pixelan al acercarse mucho: no es aún un mapa local detallado.

## Controles

Arrastra para girar, rueda para acercar, botón central y arrastre para inclinar. Haz clic sobre el globo para seleccionar un lugar. Los accesos Continente, Región y Local centran la selección, o el centro de la cámara si no hay selección. N orienta la vista al norte.

## Arquitectura futura

1. Separar visualización y simulación económica en módulos TypeScript.
2. Añadir límites políticos y ciudades con datos licenciados.
3. Generar sectores locales y modelos industriales según niveles de detalle, usando coordenadas geográficas persistentes.
4. Incorporar herramientas de construcción y parcelas.
5. Elegir proveedores de datos compatibles con el lanzamiento comercial y sus costes.

La primera versión no incluye todavía edificios, carreteras, economía, guardado ni despliegue web público. Los mapas actuales son referencias modernas, no reconstrucciones históricas.

Documentación: https://cesium.com/learn/cesiumjs-learn/cesiumjs-quickstart/

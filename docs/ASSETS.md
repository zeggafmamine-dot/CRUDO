# Pipeline Blender → GLB
Modelar activos originales (pozo, refinería, puerto), escala metros, eje Z arriba en Blender, aplicar transformaciones y exportar glTF 2.0/GLB. Conservar .blend y autor/licencia de cada textura/sonido. Presupuesto por LOD y atlas; futuro KTX2/Basis y Meshopt/Draco tras medir. Separar modelos de datos de simulación, identificarlos por modelId. No se han creado activos 3D aún.

# 3DTexel — terrain detail
- Asset: Small Rock Grass — Lucas Anton Gomez / 3DTexel.
- Product: https://3dtexel.com/product/small-rock-grass/
- License: CC0 1.0, https://3dtexel.com/asset-license/
- Public albedo preview: https://3dtexel.com/wp-content/uploads/2025/02/Grass-Rocky-Ground_Diffuse.webp
- Only the publicly displayed WebP preview is used, not the account-only full-resolution archive.
- Runtime prefers a locally vendored file at textures/3dtexel/grass-rocky-ground.webp; the public image is a secondary source. If neither can be read, original procedural detail remains active.
- The image is downsampled to 256 × 256, converted to luminance and blended by multiplication with biome vertex colors. One shared texture, mipmaps, no geometry changes on zoom. No normal, displacement or additional mesh cost.

## Geographic sandbox — Oil Creek, Pennsylvania
Fixed 6144 × 6144 m map centered at 41.59° N, 79.68° W. Elevations: Mapzen/AWS Terrain Tiles (USGS 3DEP for US coverage), https://registry.opendata.aws/terrain-tiles/ and https://github.com/tilezen/joerd/blob/master/docs/attribution.md. Imagery: USDA NAIP / USGS The National Map, public domain for continental US; https://www.usgs.gov/faqs/what-are-terms-uselicensing-map-services-and-data-national-map. Modern photography, not historical reconstruction. 8 m fixed mesh; 2048 px aerial image; native DEM resolution varies. No API key; local cached resources preferred, public services as fallback. Terrain, placement and pipeline heights share one sampler. If remote and local DEM fail, retain synthetic landscape and display fallback status. If only imagery fails, retain real relief with procedural colors. No external tile requests during camera motion.

# Pipeline Blender → GLB
Modelar activos originales (pozo, refinería, puerto), escala metros, eje Z arriba en Blender, aplicar transformaciones y exportar glTF 2.0/GLB. Conservar .blend y autor/licencia de cada textura/sonido. Presupuesto por LOD y atlas; futuro KTX2/Basis y Meshopt/Draco tras medir. Separar modelos de datos de simulación, identificarlos por modelId. No se han creado activos 3D aún.

# 3DTexel — terrain detail
- Asset: Small Rock Grass — Lucas Anton Gomez / 3DTexel.
- Product: https://3dtexel.com/product/small-rock-grass/
- License: CC0 1.0, https://3dtexel.com/asset-license/
- Public albedo preview: https://3dtexel.com/wp-content/uploads/2025/02/Grass-Rocky-Ground_Diffuse.webp
- Only the publicly displayed WebP preview is used, not the account-only full-resolution archive.
- Runtime prefers a locally vendored file at textures/3dtexel/grass-rocky-ground.webp; the public image is a secondary source. If neither can be read, original procedural detail remains active.
- The material is the primary surface regardless of DEM availability, never aerial imagery. The image is downsampled to 256 × 256, converted to luminance and blended by multiplication with biome vertex colors. One shared texture, mipmaps, no geometry changes on zoom. No normal, displacement or additional mesh cost.

## Geographic sandbox — Oil Creek, Pennsylvania
Fixed 3072 × 3072 m map centered at 41.59° N, 79.68° W. Elevations: Mapzen/AWS Terrain Tiles (USGS 3DEP for US coverage), https://registry.opendata.aws/terrain-tiles/ and https://github.com/tilezen/joerd/blob/master/docs/attribution.md. No aerial/satellite imagery is requested or used. The CC0 ground detail is tiled over procedural biome colors based on slope, altitude and noise. Fixed 8 m mesh; no dynamic LOD or resolution adjustment. Terrain, placement and pipeline heights share one sampler. If DEM fails, keep synthetic terrain. If texture fails, keep original procedural detail. The build downloads and caches the public albedo preview, when accessible, in the Vite public directory; no registration-only archive is accessed.

## Second map — McCamey, Texas (Permian Basin)
Extent 3072 × 3072 m centered at 31.10° N, 102.21° W, using the same DEM sources, fixed mesh and elevation attribution as Oil Creek. Desert Cracked Soil by Lucas Anton Gomez / 3DTexel, CC0 1.0: https://3dtexel.com/product/4131/ ; public albedo preview https://3dtexel.com/wp-content/uploads/2025/02/Desert_Cracked_Soil_1K_BaseColor.webp . Downsampled luminance with an arid palette. The full archive is not included. DEM cache is separate by map; if unavailable a distinct procedural landscape is used. Constructions are independent per map in the current session.

The Desert Cracked Soil public albedo URL returned HTTP 404 in CI. McCamey therefore falls back to the already cached CC0 Small Rock Grass luminance detail with the desert palette, then procedural detail if necessary. The original cracked-soil material requires an accessible licensed file before it can be used.

Both extents now use a shared 1536 m half-width (9.437184 km²). A legacy 6144 m DEM cache is cropped at the correct tile origin if available. Visual mesh spacing stays 8 m, and construction grid stays 4 m.

## Camera zoom
Wheel events are accumulated into a bounded logarithmic distance target, interpolated per animation frame with a velocity limit and a capped delta time. OrbitControls no longer handles wheel events directly; middle-button and touch controls retain native dolly. Construction hover raycasts are suspended during camera drag and wheel animation. The 8 m terrain mesh, mipmaps, and texture size are unchanged. Framebuffer pixel ratio is capped at 1.5 on high-DPI screens, fixed for camera movement. Numeric tests cover monotonic zoom and long frame stalls; browser checks cover both wheel directions.

## Third map — Santa Paula, California
A 3072 × 3072 m geographic extent centered at 34.43° N, 119.07° W in the historic Santa Paula/Sulphur Mountain oil district. Steep canyon terrain is described by California Geological Survey report SHZR 061: https://www.conservation.ca.gov/cgs/documents/publications/shzr/SHZR_061_Santa_Paula.pdf . DEM uses the same USGS/Mapzen elevation tiles; actual relief is not exaggerated. The distinct procedural backup has steep ridges, gullies and a buildable valley, and is labeled synthetic when DEM retrieval fails. Material: Rock With Lichen by Lucas Anton Gomez / 3DTexel, CC0, https://3dtexel.com/product/rock-lichen-pbr-material/ ; verified public albedo preview https://3dtexel.com/wp-content/uploads/2025/03/T_Rock_Lichen_10_Jpeg_BaseColor.webp. If unavailable, Small Rock Grass or original procedural detail is used. No aerial imagery. Fixed 8 m mesh, 4 m construction grid, independent session installations and shared smooth zoom.

## Building models
Twenty original procedural Three.js building variants (ten extraction, ten crude storage). Each has a named level, real footprint in metres, foundations, component-specific geometry and material batches to reduce draw calls. No refinery, manufacturing plant or new asset dependencies. Sizes are gameplay design, not engineering specifications. Level 1 remains the default; high levels can be placed directly in development. No economy/capacity or upgrade transaction is implemented.

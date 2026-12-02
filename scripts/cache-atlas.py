"""Cache public-domain Natural Earth rasters as small equirectangular JPEGs."""
from pathlib import Path
import tempfile, zipfile, urllib.request, os, sys
from PIL import Image, ImageOps

root = Path(__file__).resolve().parents[1] / "public" / "atlas"
root.mkdir(parents=True, exist_ok=True)
relief, ocean = root / "gray-earth.jpg", root / "ocean-bottom.jpg"
def valid(path):
    try:
        with Image.open(path) as im:
            return im.size == (4096, 2048) and im.format == "JPEG"
    except Exception:
        return False
def save(image, path):
    tmp = path.with_suffix(".tmp")
    image.save(tmp, format="JPEG", quality=86, optimize=True)
    os.replace(tmp, path)
if valid(relief) and valid(ocean):
    print("Natural Earth atlas cached")
    sys.exit(0)
with tempfile.TemporaryDirectory() as work:
    for variant in ["GRAY_50M_SR_OB", "GRAY_50M_SR_W"]:
        try:
            url = "https://naturalearth.s3.amazonaws.com/50m_raster/" + variant + ".zip"
            target = Path(work) / (variant + ".zip")
            request = urllib.request.Request(url, headers={"User-Agent":"CRUDO atlas experiment (public-domain Natural Earth raster)"})
            with urllib.request.urlopen(request, timeout=30) as response, target.open("wb") as out:
                while chunk := response.read(1024 * 1024):
                    out.write(chunk)
            with zipfile.ZipFile(target) as archive:
                tif = next(n for n in archive.namelist() if n.lower().endswith((".tif", ".tiff")))
                with archive.open(tif) as stream, Image.open(stream) as source:
                    if source.width != 2 * source.height:
                        raise ValueError("Unexpected global raster aspect ratio")
                    gray = source.convert("L").resize((4096, 2048), Image.Resampling.LANCZOS)
            # Low contrast preserves the underlying political palette; no borders.
            save(gray.point([round(184 + v*71/255) for v in range(256)]).convert("RGB"), relief)
            if variant.endswith("_OB"):
                save(ImageOps.colorize(gray, black="#203442", white="#547582"), ocean)
                print("Natural Earth relief + ocean bathymetry cached")
            else:
                print("Natural Earth relief cached; ocean gradient fallback")
            break
        except Exception as error:
            print(f"{variant}: {error}", file=sys.stderr)
    else:
        sys.exit(1)

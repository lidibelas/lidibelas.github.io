"""Prepara imagens antes do envio ao GitHub, sem modificar originais.
Uso: python scripts/prepare_images.py foto.jpg --category records --output pasta-local
       python scripts/prepare_images.py --check
"""
import argparse
import io
from pathlib import Path
from PIL import Image, ImageOps, ImageCms

ROOT = Path(__file__).resolve().parents[1]
# Máximo da maior dimensão e do arquivo final (bytes).
LIMITS = {"profile": (1000, 350_000), "about": (1200, 400_000),
          "records": (1600, 500_000), "institutions": (512, 180_000)}
FORMATS = {".jpg": "JPEG", ".jpeg": "JPEG", ".png": "PNG", ".webp": "WEBP"}
METADATA = {"exif", "xmp", "XML:com.adobe.xmp", "icc_profile", "comment", "photoshop", "iptc"}
Image.MAX_IMAGE_PIXELS = 50_000_000

def check_file(path, category):
    dimension, size = LIMITS[category]
    with Image.open(path) as image:
        image.verify()
    with Image.open(path) as image:
        if image.format != FORMATS.get(path.suffix.lower()):
            raise ValueError(f"{path}: extensão e formato não correspondem")
        if getattr(image, "n_frames", 1) != 1:
            raise ValueError(f"{path}: apenas imagens estáticas")
        if max(image.size) > dimension or path.stat().st_size > size:
            raise ValueError(f"{path}: excede {dimension}px ou {size // 1000} KB")
        if image.getexif() or METADATA.intersection(image.info) or any(
            k not in {"jfif", "jfif_version", "jfif_unit", "jfif_density", "progressive",
                      "progression", "dpi", "transparency", "srgb", "gamma", "chromaticity",
                      "loop", "background", "timestamp", "duration"} for k in image.info
        ):
            raise ValueError(f"{path}: contém metadados; prepare a imagem antes do envio")

def prepared_bytes(path, category, format=None):
    dimension, max_bytes = LIMITS[category]
    with Image.open(path) as original:
        if getattr(original, "n_frames", 1) != 1:
            raise ValueError("Use imagem estática")
        im = ImageOps.exif_transpose(original)
        alpha = im.mode in {"RGBA", "LA"} or "transparency" in im.info
        fmt = format or ("PNG" if category == "institutions" else "JPEG")
        if im.info.get("icc_profile"):
            try:
                im = ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(im.info["icc_profile"])), ImageCms.createProfile("sRGB"), outputMode="RGBA" if alpha else "RGB")
            except (OSError, ValueError, ImageCms.PyCMSError):
                pass
        if fmt == "JPEG" and alpha:
            rgba = im.convert("RGBA")
            flat = Image.new("RGB", rgba.size, "#faf8f3")
            flat.paste(rgba, mask=rgba.getchannel("A"))
            im = flat
        else:
            im = im.convert("RGBA" if alpha and fmt != "JPEG" else "RGB")
        im.thumbnail((dimension, dimension), Image.Resampling.LANCZOS)
        # Copiar pixels em uma imagem nova remove EXIF, GPS, XMP e comentários.
        fresh = Image.new(im.mode, im.size)
        fresh.paste(im)
        im = fresh
        for _ in range(12):
            for quality in (88, 82, 76, 70, 64):
                out = io.BytesIO()
                kwargs = {"quality": quality, "optimize": True, "progressive": True} if fmt == "JPEG" else ({"quality": quality, "method": 6} if fmt == "WEBP" else {"optimize": True})
                im.save(out, format=fmt, **kwargs)
                if out.tell() <= max_bytes:
                    return out.getvalue()
                if fmt == "PNG":
                    break
            im = im.resize((max(1, round(im.width * .8)), max(1, round(im.height * .8))), Image.Resampling.LANCZOS)
        raise ValueError("Não foi possível respeitar o tamanho máximo")

def check_all(root=ROOT):
    for category in LIMITS:
        for path in (root / "images" / category).iterdir():
            if path.name == ".gitkeep":
                continue
            if not path.is_file() or path.suffix.lower() not in FORMATS:
                raise ValueError(f"Formato inesperado: {path}")
            check_file(path, category)
    print("Todas as imagens respeitam tamanho, formato e privacidade.")

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image", nargs="?", type=Path)
    parser.add_argument("--category", choices=LIMITS)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    if args.check:
        check_all()
        return
    if not (args.image and args.category and args.output):
        parser.error("Informe imagem, categoria e pasta de saída.")
    fmt = "PNG" if args.category == "institutions" else "JPEG"
    args.output.mkdir(parents=True, exist_ok=True)
    new = args.output / (args.image.stem + (".png" if fmt == "PNG" else ".jpg"))
    if new.exists():
        raise FileExistsError(f"Arquivo já existe: {new}")
    new.write_bytes(prepared_bytes(args.image, args.category, fmt))
    check_file(new, args.category)
    print(f"Pronta: {new} ({new.stat().st_size / 1000:.0f} KB)")

if __name__ == "__main__":
    main()

import json
from pathlib import Path

from PIL import Image

LOGO = Path(__file__).resolve().parents[2] / "04_genetic_algorithms" / "data" / "fmi-logo-eng.png"
image = Image.open(LOGO).convert("RGB")
print(json.dumps({f"{w}x{h}": {"w": w, "h": h, "rgb": list(image.resize((w, h)).tobytes())}
                  for w, h in ((24, 24), (48, 31), (64, 41))}))

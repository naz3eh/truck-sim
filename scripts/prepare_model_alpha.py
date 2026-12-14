#!/usr/bin/env python3
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SPECS = {
    "island_tree_01": ("island_tree_01_leaves_diff_1k.jpg", "island_tree_01_leaves_alpha_1k.jpg"),
    "island_tree_02": ("island_tree_02_leaves_diff_1k.jpg", "island_tree_02_leaves_alpha_1k.jpg"),
    "grass_medium_02": ("grass_medium_02_diff_1k.jpg", "grass_medium_02_alpha_1k.jpg"),
    "shrub_sorrel_01": ("shrub_sorrel_01_diff_1k.jpg", "shrub_sorrel_01_alpha_1k.jpg"),
}


def main() -> int:
    for model_id, (diffuse_name, alpha_name) in SPECS.items():
        folder = ROOT / "model-src" / model_id
        gltf_path = folder / f"{model_id}.gltf"
        diffuse_path = folder / "textures" / diffuse_name
        alpha_path = folder / "textures" / alpha_name
        for path in (gltf_path, diffuse_path, alpha_path):
            if not path.exists():
                raise RuntimeError(f"missing {path}")

        diffuse = Image.open(diffuse_path).convert("RGB")
        alpha = Image.open(alpha_path).convert("L")
        if alpha.size != diffuse.size:
            alpha = alpha.resize(diffuse.size, Image.Resampling.LANCZOS)
        rgba = diffuse.convert("RGBA")
        rgba.putalpha(alpha)
        rgba_name = f"{model_id}_basecolor_alpha.png"
        rgba.save(folder / "textures" / rgba_name, optimize=True)

        data = json.loads(gltf_path.read_text())
        replaced = 0
        for material in data.get("materials", []):
            if material.get("alphaMode") not in {"BLEND", "MASK"}:
                continue
            texture_ref = material.get("pbrMetallicRoughness", {}).get("baseColorTexture")
            if texture_ref is None:
                continue
            texture = data["textures"][texture_ref["index"]]
            image = data["images"][texture["source"]]
            image["uri"] = f"textures/{rgba_name}"
            image["mimeType"] = "image/png"
            replaced += 1
        if replaced != 1:
            raise RuntimeError(f"{model_id}: expected one alpha material, found {replaced}")
        (folder / f"{model_id}.prepared.gltf").write_text(json.dumps(data, separators=(",", ":")))
        print(f"{model_id}: alpha texture prepared")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

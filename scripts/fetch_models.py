#!/usr/bin/env python3
import json
import subprocess
import sys
from pathlib import Path

IDS = [
    "island_tree_01",
    "island_tree_02",
    "modular_electricity_poles",
    "concrete_road_barrier_02",
    "street_lamp_02",
    "old_tyre",
    "shrub_sorrel_01",
    "grass_medium_02",
    "rock_09",
    "barrel_03",
]

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "model-src"
ALPHA_TEXTURES = {
    "island_tree_01": "island_tree_01_leaves_alpha_1k.jpg",
    "island_tree_02": "island_tree_02_leaves_alpha_1k.jpg",
    "grass_medium_02": "grass_medium_02_alpha_1k.jpg",
    "shrub_sorrel_01": "shrub_sorrel_01_alpha_1k.jpg",
}


def curl_json(url: str) -> dict:
    result = subprocess.run(["curl", "-fsSL", url], capture_output=True)
    if result.returncode != 0:
        raise RuntimeError(f"failed to fetch {url}")
    return json.loads(result.stdout.decode("utf-8"))


def curl_file(url: str, target: Path) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    result = subprocess.run(["curl", "-fsSL", url, "-o", str(target)], capture_output=True)
    if result.returncode != 0 or not target.exists():
        raise RuntimeError(f"failed to download {url}")


def main() -> int:
    for model_id in IDS:
        api_url = f"https://api.polyhaven.com/files/{model_id}"
        data = curl_json(api_url)
        try:
            gltf = data["gltf"]["1k"]["gltf"]
        except KeyError as exc:
            raise RuntimeError(f"missing 1k gltf entry for {model_id}") from exc
        folder = SRC / model_id
        curl_file(gltf["url"], folder / f"{model_id}.gltf")
        for relative, entry in gltf.get("include", {}).items():
            curl_file(entry["url"], folder / relative)
        alpha_name = ALPHA_TEXTURES.get(model_id)
        if alpha_name:
            alpha_url = f"https://dl.polyhaven.org/file/ph-assets/Models/jpg/1k/{model_id}/{alpha_name}"
            curl_file(alpha_url, folder / "textures" / alpha_name)
        print(f"{model_id}: {1 + len(gltf.get('include', {}))} files")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"fetch_models failed: {error}", file=sys.stderr)
        raise SystemExit(1)

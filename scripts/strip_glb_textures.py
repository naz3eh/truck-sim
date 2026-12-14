#!/usr/bin/env python3
"""Strip normal/metallic-roughness/occlusion/emissive textures from a GLB.

Keeps only base color textures, repacks the binary chunk, and reindexes
textures, images, and bufferViews. Setup-time tooling for LOD variants.
"""
import json
import struct
import sys
from pathlib import Path

DROP_MATERIAL_KEYS = ("normalTexture", "occlusionTexture", "emissiveTexture")
DROP_PBR_KEYS = ("metallicRoughnessTexture",)


def strip(data: bytes) -> bytes:
    magic, version, _length = struct.unpack_from("<III", data, 0)
    if magic != 0x46546C67:
        raise RuntimeError("not a GLB file")
    json_len, json_type = struct.unpack_from("<II", data, 12)
    if json_type != 0x4E4F534A:
        raise RuntimeError("missing JSON chunk")
    gltf = json.loads(data[20:20 + json_len])
    offset = 20 + json_len
    bin_chunk = b""
    if offset < len(data):
        bin_len, bin_type = struct.unpack_from("<II", data, offset)
        if bin_type == 0x004E4942:
            bin_chunk = data[offset + 8:offset + 8 + bin_len]

    materials = gltf.get("materials", [])
    for material in materials:
        for key in DROP_MATERIAL_KEYS:
            material.pop(key, None)
        pbr = material.get("pbrMetallicRoughness")
        if pbr:
            for key in DROP_PBR_KEYS:
                pbr.pop(key, None)

    textures = gltf.get("textures", [])
    used_textures = set()
    for material in materials:
        pbr = material.get("pbrMetallicRoughness", {})
        for key in ("baseColorTexture",):
            ref = pbr.get(key)
            if ref is not None:
                used_textures.add(ref["index"])
    tex_map = {}
    new_textures = []
    for index, texture in enumerate(textures):
        if index in used_textures:
            tex_map[index] = len(new_textures)
            new_textures.append(texture)
    for material in materials:
        pbr = material.get("pbrMetallicRoughness", {})
        for key in ("baseColorTexture",):
            ref = pbr.get(key)
            if ref is not None:
                ref["index"] = tex_map[ref["index"]]
    if textures:
        gltf["textures"] = new_textures

    def texture_source(texture):
        if texture.get("source") is not None:
            return texture.get("source")
        webp = texture.get("extensions", {}).get("EXT_texture_webp")
        if webp is not None:
            return webp.get("source")
        return None

    def set_texture_source(texture, value):
        if texture.get("source") is not None:
            texture["source"] = value
        webp = texture.get("extensions", {}).get("EXT_texture_webp")
        if webp is not None and webp.get("source") is not None:
            webp["source"] = value

    images = gltf.get("images", [])
    used_images = set()
    for texture in new_textures:
        source = texture_source(texture)
        if source is not None:
            used_images.add(source)
    img_map = {}
    new_images = []
    for index, image in enumerate(images):
        if index in used_images:
            img_map[index] = len(new_images)
            new_images.append(image)
    for texture in new_textures:
        if texture_source(texture) is not None:
            set_texture_source(texture, img_map[texture_source(texture)])
    if images:
        gltf["images"] = new_images

    referenced = set()

    def collect(node):
        if isinstance(node, dict):
            for key, value in node.items():
                if key == "bufferView" and isinstance(value, int):
                    referenced.add(value)
                else:
                    collect(value)
        elif isinstance(node, list):
            for item in node:
                collect(item)

    collect({key: gltf[key] for key in gltf if key != "bufferViews"})

    buffer_views = gltf.get("bufferViews", [])
    bv_map = {}
    new_views = []
    new_bin = bytearray()
    for index, view in enumerate(buffer_views):
        if index not in referenced:
            continue
        start = view.get("byteOffset", 0)
        end = start + view["byteLength"]
        while len(new_bin) % 4:
            new_bin.append(0)
        bv_map[index] = len(new_views)
        new_view = dict(view)
        new_view["byteOffset"] = len(new_bin)
        new_views.append(new_view)
        new_bin += bin_chunk[start:end]

    def remap(node):
        if isinstance(node, dict):
            for key, value in node.items():
                if key == "bufferView" and isinstance(value, int):
                    node[key] = bv_map[value]
                else:
                    remap(value)
        elif isinstance(node, list):
            for item in node:
                remap(item)

    remap({key: gltf[key] for key in gltf if key != "bufferViews"})
    gltf["bufferViews"] = new_views
    if gltf.get("buffers"):
        gltf["buffers"][0]["byteLength"] = len(new_bin)

    json_out = json.dumps(gltf, separators=(",", ":")).encode()
    while len(json_out) % 4:
        json_out += b" "
    while len(new_bin) % 4:
        new_bin.append(0)
    total = 12 + 8 + len(json_out) + (8 + len(new_bin) if new_bin else 0)
    out = bytearray()
    out += struct.pack("<III", 0x46546C67, version, total)
    out += struct.pack("<II", len(json_out), 0x4E4F534A)
    out += json_out
    if new_bin:
        out += struct.pack("<II", len(new_bin), 0x004E4942)
        out += bytes(new_bin)
    return bytes(out)


def main() -> int:
    source = Path(sys.argv[1])
    target = Path(sys.argv[2])
    target.write_bytes(strip(source.read_bytes()))
    print(f"{source.name}: {source.stat().st_size} -> {target.stat().st_size}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

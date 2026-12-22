"""Recolor Quaternius tactical operators and export animated GLBs."""

from __future__ import annotations

import os
import sys

import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SRC = os.path.join(ROOT, "assets-src")
OUT = os.path.join(ROOT, "public", "models")


def principled(
    name: str,
    color: tuple[float, float, float],
    metallic: float,
    roughness: float,
    coat: float = 0.0,
    emission: tuple[float, float, float] | None = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if not bsdf:
        return mat
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
        if "Coat Roughness" in bsdf.inputs:
            bsdf.inputs["Coat Roughness"].default_value = 0.12
    elif "Clearcoat" in bsdf.inputs:
        bsdf.inputs["Clearcoat"].default_value = coat
    if emission:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        elif "Emission" in bsdf.inputs:
            bsdf.inputs["Emission"].default_value = (*emission, 1.0)
    return mat


def role_for(name: str) -> str:
    key = name.lower()
    if "visor" in key or key in {"grey", "gray"}:
        return "visor"
    if "skin" in key:
        return "skin"
    if "black" in key or key == "swat_black":
        return "plate"
    if "hair" in key:
        return "hair"
    return "cordura"


def apply_palette(palette: dict[str, bpy.types.Material]) -> None:
    for obj in bpy.data.objects:
        if obj.type != "MESH" or not obj.data:
            continue
        for slot in obj.material_slots:
            src_name = slot.material.name if slot.material else obj.name
            slot.material = palette[role_for(src_name)]


def ground_and_scale(scale: float) -> None:
    bpy.context.view_layer.update()
    meshes = [obj for obj in bpy.data.objects if obj.type == "MESH"]
    if not meshes:
        return
    min_z = min((obj.matrix_world @ v.co).z for obj in meshes for v in obj.data.vertices)
    roots = [obj for obj in bpy.data.objects if obj.parent is None]
    for root in roots:
        root.location.z -= min_z
        root.scale *= scale
    bpy.context.view_layer.update()
    meshes = [obj for obj in bpy.data.objects if obj.type == "MESH"]
    min_z = min((obj.matrix_world @ v.co).z for obj in meshes for v in obj.data.vertices)
    for root in roots:
        root.location.z -= min_z


def export_glb(path: str) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_animations=True,
        export_skins=True,
        export_materials="EXPORT",
        export_yup=True,
        export_apply=False,
        export_animation_mode="ACTIONS",
        export_nla_strips=True,
        export_force_sampling=True,
        export_optimize_animation_size=False,
    )
    print(f"Wrote {path} actions={len(bpy.data.actions)}")


def build_variant(source: str, dest: str, kind: str, scale: float) -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=source)
    apply_palette(make_palette(kind))
    ground_and_scale(scale)
    export_glb(dest)


def palettes() -> dict[str, dict[str, bpy.types.Material]]:
    # Materials are created inside each fresh scene, so this only returns specs.
    return {}


def make_palette(kind: str) -> dict[str, bpy.types.Material]:
    if kind == "rival":
        return {
            "cordura": principled("CorduraCharcoal", (0.20, 0.22, 0.25), 0.06, 0.78),
            "plate": principled("PlateGunmetal", (0.11, 0.12, 0.14), 0.42, 0.36, coat=0.18),
            "skin": principled("SkinNatural", (0.50, 0.34, 0.22), 0.0, 0.62),
            "hair": principled("HairDark", (0.08, 0.06, 0.05), 0.0, 0.55),
            "visor": principled(
                "VisorRescueOrange",
                (0.24, 0.10, 0.04),
                0.85,
                0.08,
                coat=1.0,
                emission=(0.98, 0.42, 0.08),
                emission_strength=1.4,
            ),
        }
    if kind == "commander":
        return {
            "cordura": principled("ObsidianSteel", (0.09, 0.10, 0.12), 0.72, 0.24, coat=0.38),
            "plate": principled("ObsidianPlate", (0.07, 0.08, 0.10), 0.78, 0.22, coat=0.42),
            "skin": principled("SkinNatural", (0.46, 0.32, 0.22), 0.0, 0.58),
            "hair": principled("HairDark", (0.05, 0.04, 0.04), 0.0, 0.5),
            "visor": principled(
                "VisorCrimsonAmber",
                (0.28, 0.06, 0.03),
                0.82,
                0.08,
                coat=1.0,
                emission=(1.0, 0.24, 0.06),
                emission_strength=2.4,
            ),
        }
    # ally + female ally share the slate/navy tactical palette
    return {
        "cordura": principled("CorduraNavy", (0.15, 0.22, 0.30), 0.06, 0.76),
        "plate": principled("PlateTitanium", (0.24, 0.28, 0.34), 0.48, 0.34, coat=0.22),
        "skin": principled("SkinNatural", (0.52, 0.36, 0.24), 0.0, 0.62),
        "hair": principled("HairBrown", (0.16, 0.09, 0.05), 0.0, 0.58),
        "visor": principled(
            "VisorCyan",
            (0.04, 0.18, 0.24),
            0.85,
            0.08,
            coat=1.0,
            emission=(0.12, 0.78, 0.98),
            emission_strength=1.35,
        ),
    }


def main() -> None:
    swat = os.path.join(SRC, "quaternius_SWAT_animated.glb")
    soldier = os.path.join(SRC, "quaternius_WomenSoldier_animated.glb")
    jobs = [
        (swat, "operator_rival.glb", "rival", 1.0),
        (swat, "operator_ally.glb", "ally", 1.0),
        (swat, "operator_commander.glb", "commander", 1.12),
        (soldier, "operator_female_ally.glb", "ally", 1.0),
    ]
    for source, filename, kind, scale in jobs:
        if not os.path.isfile(source):
            raise SystemExit(f"Missing source {source}")
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build_variant(source, os.path.join(OUT, filename), kind, scale)


if __name__ == "__main__":
    main()
    sys.exit(0)

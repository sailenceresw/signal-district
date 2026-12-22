"""Generate an articulated field operator GLB."""

import os
import sys

sys.path.append(os.path.dirname(__file__))

from common import cube, cylinder, export_glb, material, out_path, reset_scene, sphere, uv_unwrap  # noqa: E402


def build() -> None:
    reset_scene()
    cloth = material("Cloth", (0.28, 0.32, 0.27, 1), 0.04, 0.78)
    vest = material("Vest", (0.36, 0.31, 0.22, 1), 0.08, 0.62)
    helm = material("Helmet", (0.18, 0.20, 0.22, 1), 0.35, 0.38)
    visor = material("Visor", (0.12, 0.18, 0.22, 0.55), 0.4, 0.08)
    skin = material("Skin", (0.72, 0.58, 0.46, 1), 0.0, 0.68)
    dark = material("Boots", (0.07, 0.07, 0.07, 1), 0.05, 0.88)
    orange = material("Band", (0.75, 0.38, 0.12, 1), 0.25, 0.4)
    metal = material("Gun", (0.5, 0.52, 0.55, 1), 0.75, 0.3)
    parts = [
        sphere("Pelvis", (0, 0, 0.95), 0.13, cloth, 18),
        cube("Torso", (0, 0.01, 1.26), (0.18, 0.11, 0.22), vest, 0.02),
        cube("VestPlate", (0, 0.10, 1.28), (0.15, 0.03, 0.16), vest, 0.008),
        cube("Pack", (0, -0.16, 1.28), (0.13, 0.06, 0.16), cloth, 0.012),
        cylinder("Antenna", (0.08, -0.18, 1.52), 0.006, 0.22, metal, verts=8, bevel=0.0),
        sphere("ShoulderL", (-0.22, 0.0, 1.40), 0.07, vest, 14),
        sphere("ShoulderR", (0.22, 0.0, 1.40), 0.07, vest, 14),
        cylinder("ArmL", (-0.24, 0.02, 1.18), 0.045, 0.36, cloth, verts=14),
        cylinder("ArmR", (0.22, 0.10, 1.16), 0.045, 0.34, cloth, (0.7, 0, 0), 14),
        sphere("Head", (0, 0.01, 1.64), 0.11, skin, 20),
        sphere("Helmet", (0, 0.0, 1.68), 0.135, helm, 22),
        cube("Visor", (0, 0.10, 1.64), (0.10, 0.03, 0.035), visor, 0.004),
        cylinder("LegL", (-0.09, 0.0, 0.52), 0.055, 0.62, cloth, verts=14),
        cylinder("LegR", (0.09, 0.0, 0.52), 0.055, 0.62, cloth, verts=14),
        cube("BootL", (-0.09, 0.04, 0.08), (0.06, 0.10, 0.05), dark, 0.01),
        cube("BootR", (0.09, 0.04, 0.08), (0.06, 0.10, 0.05), dark, 0.01),
        cube("Band", (0, 0.0, 1.42), (0.19, 0.12, 0.025), orange, 0.004),
        cube("GunBody", (0.16, 0.28, 1.16), (0.028, 0.16, 0.038), metal, 0.006),
        cylinder("GunBarrel", (0.16, 0.46, 1.18), 0.012, 0.18, metal, (1.5708, 0, 0), 16),
    ]
    uv_unwrap(parts)
    export_glb(out_path("field_operator.glb"))


if __name__ == "__main__":
    build()

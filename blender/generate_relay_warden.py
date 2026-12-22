"""Generate the Relay Warden boss GLB."""

import math
import os
import sys

sys.path.append(os.path.dirname(__file__))

from common import cube, cylinder, export_glb, material, out_path, reset_scene, sphere, torus, uv_unwrap  # noqa: E402


def build() -> None:
    reset_scene()
    dark = material("Hull", (0.16, 0.18, 0.20, 1), 0.72, 0.34)
    metal = material("Deck", (0.55, 0.57, 0.6, 1), 0.85, 0.28)
    hazard = material("Hazard", (0.82, 0.64, 0.12, 1), 0.1, 0.45)
    grey = material("Cabin", (0.34, 0.36, 0.38, 1), 0.18, 0.42)
    orange = material("WeakPoint", (0.85, 0.38, 0.12, 1), 0.2, 0.32, (1.0, 0.4, 0.1), 2.5)
    glass = material("Canopy", (0.2, 0.28, 0.34, 0.45), 0.2, 0.08)
    parts = [
        cylinder("Hull", (0, 0, 0), 2.55, 0.55, dark, verts=32, bevel=0.02),
        cylinder("Deck", (0, 0, 0.38), 2.15, 0.16, metal, verts=32),
        cube("Cabin", (0, 0.1, 0.82), (0.85, 0.7, 0.32), grey, 0.03),
        sphere("Canopy", (0, 0.35, 0.95), 0.42, glass, 20),
        cube("Stripe", (0, 0, 0.12), (2.6, 0.16, 0.05), hazard, 0.004),
        cylinder("Mast", (0, 0, 1.7), 0.08, 1.5, metal, verts=16),
        cylinder("Dish", (0, 0, 2.5), 0.48, 0.08, metal, verts=24),
        torus("RadarRing", (0, 0, 2.5), 0.5, 0.03, metal),
        cylinder("TurbineL", (-1.1, -0.2, 0.15), 0.28, 0.7, dark, (1.5708, 0, 0), 20),
        cylinder("TurbineR", (1.1, -0.2, 0.15), 0.28, 0.7, dark, (1.5708, 0, 0), 20),
        cylinder("Spot", (0, 0.2, -0.35), 0.16, 0.12, metal, verts=16),
    ]
    for i in range(6):
        angle = (i / 6.0) * math.tau
        x = math.cos(angle) * 3.35
        y = math.sin(angle) * 3.35
        parts.append(cube(f"Arm{i}", (x * 0.55, y * 0.55, 0.06), (0.85, 0.12, 0.06), dark, 0.012))
        parts.append(cylinder(f"Motor{i}", (x, y, 0.12), 0.22, 0.26, metal, verts=18))
        parts.append(torus(f"Duct{i}", (x, y, 0.22), 0.55, 0.035, grey))
        parts.append(cube(f"Rotor{i}", (x, y, 0.28), (0.7, 0.07, 0.018), grey, 0.002))
        parts.append(sphere(f"Weak{i}", (x, y, 0.18), 0.16, orange, 14))
    uv_unwrap(parts)
    export_glb(out_path("relay_warden.glb"))


if __name__ == "__main__":
    build()

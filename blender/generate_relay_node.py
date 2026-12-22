"""Generate the Street Relay Node GLB."""

import os
import sys

sys.path.append(os.path.dirname(__file__))

from common import cube, cylinder, export_glb, material, out_path, reset_scene, uv_unwrap  # noqa: E402


def build() -> None:
    reset_scene()
    metal = material("Cabinet", (0.45, 0.48, 0.46, 1), 0.7, 0.4)
    dark = material("Door", (0.25, 0.27, 0.28, 1), 0.65, 0.42)
    hazard = material("Vent", (0.78, 0.62, 0.12, 1), 0.1, 0.5)
    parts = [
        cube("Cabinet", (0, 0, 0.68), (0.35, 0.23, 0.68), metal),
        cube("Door", (0, 0.24, 0.70), (0.31, 0.02, 0.58), dark),
        cube("Vent", (0, 0.26, 1.15), (0.20, 0.01, 0.09), hazard),
        cylinder("Mast", (0, 0, 2.05), 0.03, 1.4, dark),
        cylinder("Dish", (0, 0, 2.7), 0.16, 0.08, metal),
    ]
    uv_unwrap(parts)
    export_glb(out_path("street_relay_node.glb"))


if __name__ == "__main__":
    build()

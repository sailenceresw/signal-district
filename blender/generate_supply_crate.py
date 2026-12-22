"""Generate the Field Supply Crate GLB."""

import os
import sys

sys.path.append(os.path.dirname(__file__))

from common import cube, export_glb, material, out_path, reset_scene, uv_unwrap  # noqa: E402


def build() -> None:
    reset_scene()
    grey = material("Crate", (0.42, 0.40, 0.34, 1), 0.15, 0.6)
    dark = material("Lid", (0.25, 0.26, 0.27, 1), 0.6, 0.4)
    orange = material("Band", (0.72, 0.36, 0.14, 1), 0.2, 0.45)
    metal = material("Latch", (0.55, 0.56, 0.58, 1), 0.8, 0.3)
    parts = [
        cube("Box", (0, 0, 0.22), (0.35, 0.24, 0.21), grey),
        cube("Lid", (0, 0, 0.46), (0.36, 0.25, 0.03), dark),
        cube("Band", (0, 0, 0.28), (0.37, 0.06, 0.04), orange),
        cube("Latch", (0, 0.26, 0.40), (0.04, 0.02, 0.04), metal),
    ]
    uv_unwrap(parts)
    export_glb(out_path("field_supply_crate.glb"))


if __name__ == "__main__":
    build()

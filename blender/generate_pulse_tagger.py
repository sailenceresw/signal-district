"""Generate a sculpted Pulse Tagger GLB."""

import os
import sys

sys.path.append(os.path.dirname(__file__))

from common import cube, cylinder, export_glb, material, out_path, reset_scene, sphere, torus, uv_unwrap  # noqa: E402


def build() -> None:
    reset_scene()
    grey = material("PolymerGrey", (0.28, 0.30, 0.32, 1), 0.12, 0.48)
    orange = material("AnodizedOrange", (0.78, 0.38, 0.12, 1), 0.45, 0.32)
    metal = material("BrushedMetal", (0.62, 0.64, 0.67, 1), 0.88, 0.28)
    dark = material("DarkMetal", (0.12, 0.13, 0.14, 1), 0.7, 0.35)
    glass = material("ReflexGlass", (0.45, 0.68, 0.82, 0.28), 0.0, 0.04)
    glow = material("Reticle", (0.95, 0.22, 0.12, 1), 0.0, 0.3, (1.0, 0.25, 0.1), 4.0)
    parts = [
        cube("Receiver", (0, 0.02, 0.0), (0.038, 0.22, 0.058), grey, 0.01),
        cube("Upper", (0, 0.04, 0.055), (0.03, 0.18, 0.018), dark, 0.004),
        cube("Rail", (0, 0.03, 0.078), (0.014, 0.16, 0.008), metal, 0.002),
        cube("Handguard", (0, 0.22, 0.01), (0.034, 0.10, 0.04), grey, 0.008),
        cylinder("Barrel", (0, 0.38, 0.012), 0.015, 0.22, metal, (1.5708, 0, 0), 28),
        cylinder("Shroud", (0, 0.30, 0.012), 0.024, 0.12, dark, (1.5708, 0, 0), 28),
        cylinder("Emitter", (0, 0.50, 0.012), 0.02, 0.045, orange, (1.5708, 0, 0), 24),
        torus("MuzzleRing", (0, 0.525, 0.012), 0.018, 0.004, metal, (1.5708, 0, 0)),
        cube("Grip", (0, -0.05, -0.10), (0.024, 0.032, 0.078), grey, 0.008),
        cube("Mag", (0, -0.12, -0.09), (0.02, 0.038, 0.07), dark, 0.005),
        cube("Stock", (0, -0.24, 0.0), (0.028, 0.09, 0.042), grey, 0.008),
        cube("StockPad", (0, -0.33, -0.01), (0.03, 0.018, 0.05), dark, 0.004),
        cube("Latch", (0.04, 0.02, 0.02), (0.006, 0.03, 0.012), orange, 0.002),
        cube("OpticBase", (0, -0.01, 0.10), (0.022, 0.04, 0.012), metal, 0.003),
        cube("OpticHood", (0, -0.01, 0.125), (0.028, 0.042, 0.024), dark, 0.004),
        cube("OpticGlass", (0, 0.028, 0.125), (0.02, 0.003, 0.016), glass, 0.0),
        sphere("ReticleDot", (0, 0.03, 0.125), 0.004, glow, 12),
        cube("HeatStrip", (0.0, 0.08, 0.062), (0.026, 0.05, 0.004), orange, 0.001),
        cube("Accent", (0, 0.0, 0.018), (0.04, 0.11, 0.008), orange, 0.002),
    ]
    uv_unwrap(parts)
    export_glb(out_path("pulse_tagger.glb"))


if __name__ == "__main__":
    build()

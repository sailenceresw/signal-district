"""Sculpt the Viper MK-I pulse tagger."""

from __future__ import annotations

import os
import sys

sys.path.append(os.path.dirname(__file__))

from common import cube, cylinder, export_glb, material, out_path, reset_scene, sphere, torus, uv_unwrap  # noqa: E402


def build() -> None:
    reset_scene()
    carbon = material("CarbonWeave", (0.07, 0.075, 0.08, 1), 0.18, 0.42)
    polymer = material("ReceiverPolymer", (0.12, 0.13, 0.15, 1), 0.22, 0.38)
    rail = material("PicatinnySteel", (0.28, 0.30, 0.33, 1), 0.82, 0.28)
    copper = material("AnodizedCopper", (0.72, 0.38, 0.16, 1), 0.78, 0.26)
    orange = material("AnodizedOrange", (0.86, 0.38, 0.10, 1), 0.55, 0.28)
    dark = material("OpticFrame", (0.05, 0.055, 0.06, 1), 0.64, 0.32)
    glass = material("ReflexGlass", (0.55, 0.72, 0.82, 0.22), 0.0, 0.04)
    reticle = material("ReticleOrange", (1.0, 0.42, 0.08, 1), 0.0, 0.22, (1.0, 0.38, 0.06), 6.0)
    cyan = material("PulseCyan", (0.12, 0.78, 0.95, 1), 0.1, 0.18, (0.15, 0.85, 1.0), 4.2)
    cell = material("PulseCell", (0.08, 0.55, 0.72, 1), 0.15, 0.2, (0.2, 0.9, 1.0), 3.4)

    parts = [
        cube("Receiver", (0, 0.00, 0.02), (0.034, 0.20, 0.052), polymer, 0.006),
        cube("Spine", (0, 0.02, 0.078), (0.016, 0.22, 0.010), rail, 0.0015),
        cube("Handguard", (0, 0.24, 0.012), (0.032, 0.12, 0.036), carbon, 0.005),
        cube("MagWellL", (-0.022, -0.10, -0.02), (0.006, 0.028, 0.055), dark, 0.002),
        cube("MagWellR", (0.022, -0.10, -0.02), (0.006, 0.028, 0.055), dark, 0.002),
        cube("MagWellBack", (0, -0.128, -0.02), (0.024, 0.006, 0.055), dark, 0.002),
        cube("Basepad", (0, -0.168, -0.02), (0.026, 0.010, 0.058), orange, 0.002),
        cube("Grip", (0, -0.06, -0.085), (0.022, 0.028, 0.070), polymer, 0.006),
        cube("Stock", (0, -0.26, 0.01), (0.026, 0.08, 0.038), carbon, 0.006),
        cube("StockPad", (0, -0.35, 0.00), (0.028, 0.016, 0.046), dark, 0.003),
        cube("OpticRail", (0, -0.02, 0.098), (0.020, 0.036, 0.008), rail, 0.001),
        cube("OpticLeft", (-0.024, -0.01, 0.128), (0.005, 0.034, 0.022), dark, 0.001),
        cube("OpticRight", (0.024, -0.01, 0.128), (0.005, 0.034, 0.022), dark, 0.001),
        cube("OpticTop", (0, -0.01, 0.150), (0.028, 0.034, 0.005), dark, 0.001),
        cube("OpticBrow", (0, 0.026, 0.150), (0.026, 0.006, 0.006), reticle, 0.0),
        cube("OpticGlass", (0, 0.024, 0.128), (0.018, 0.002, 0.016), glass, 0.0),
        sphere("ReticleDot", (0, 0.026, 0.128), 0.0032, reticle, 12),
        cylinder("Barrel", (0, 0.40, 0.016), 0.011, 0.16, rail, (1.5708, 0, 0), 28, 0.002),
        cylinder("Crown", (0, 0.50, 0.016), 0.020, 0.028, copper, (1.5708, 0, 0), 28, 0.002),
        torus("EmitterRing", (0, 0.478, 0.016), 0.016, 0.0032, cyan, (1.5708, 0, 0)),
        torus("CrownLip", (0, 0.516, 0.016), 0.018, 0.0024, copper, (1.5708, 0, 0)),
    ]
    for i in range(8):
        parts.append(cube(f"RailTooth{i}", (0, -0.06 + i * 0.028, 0.090), (0.018, 0.006, 0.006), rail, 0.0008))
    for i in range(4):
        y = 0.16 + i * 0.028
        parts.append(cube(f"Busbar{i}", (0.034, y, 0.012), (0.004, 0.022, 0.010), copper, 0.001))
        parts.append(cube(f"BusNotch{i}", (0.039, y, 0.012), (0.002, 0.008, 0.006), cyan, 0.0))
    for i in range(5):
        parts.append(cylinder(f"PulseCell{i}", (0, -0.145 + i * 0.012, -0.02), 0.007, 0.028, cell, (0, 0, 0), 12, 0.0))
    uv_unwrap([p for p in parts if p.type == "MESH"])
    export_glb(out_path("viper_mk1.glb"))


if __name__ == "__main__":
    build()

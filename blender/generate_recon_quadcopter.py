"""Generate recon and assault quadcopter GLBs."""

import os
import sys

sys.path.append(os.path.dirname(__file__))

from common import cube, cylinder, export_glb, material, out_path, reset_scene, sphere, torus, uv_unwrap  # noqa: E402


def build_quad(filename: str, assault: bool) -> None:
    reset_scene()
    carbon = material("Carbon", (0.04, 0.045, 0.05, 1), 0.35, 0.38)
    metal = material("MotorMetal", (0.55, 0.57, 0.6, 1), 0.85, 0.28)
    hazard = material("Hazard", (0.82, 0.64, 0.12, 1), 0.1, 0.45)
    polymer = material("Polymer", (0.32, 0.34, 0.36, 1), 0.12, 0.5)
    glass = material("LensGlass", (0.15, 0.22, 0.28, 0.55), 0.2, 0.08)
    led = material("StatusLed", (0.2, 0.85, 0.45, 1), 0.0, 0.3, (0.2, 1.0, 0.4), 3.0)
    strobe = material("Strobe", (1.0, 0.85, 0.4, 1), 0.0, 0.25, (1.0, 0.8, 0.3), 5.0)
    parts = [
        cube("Chassis", (0, 0, 0.01), (0.16, 0.18, 0.045), carbon, 0.012),
        cube("Canopy", (0, 0.01, 0.055), (0.12, 0.13, 0.02), polymer, 0.008),
        cube("Belly", (0, 0, -0.05), (0.10, 0.11, 0.03), polymer, 0.008),
        cube("Stripe", (0, 0, 0.078), (0.17, 0.03, 0.008), hazard, 0.002),
        cylinder("Gimbal", (0, 0.12, -0.07), 0.035, 0.04, metal, (1.5708, 0, 0), 20),
        sphere("Lens", (0, 0.155, -0.07), 0.028, glass, 20),
        torus("LedRing", (0, 0, 0.07), 0.09, 0.006, led),
        sphere("Strobe", (0.08, -0.08, 0.06), 0.012, strobe, 12),
        cylinder("Antenna", (0.06, -0.1, 0.12), 0.004, 0.12, metal, (0, 0, 0), 10, 0.0),
    ]
    for i, (x, y) in enumerate(((0.30, 0.30), (0.30, -0.30), (-0.30, 0.30), (-0.30, -0.30))):
        parts.append(cube(f"Arm{i}", (x * 0.52, y * 0.52, 0.02), (0.15, 0.028, 0.016), carbon, 0.006))
        parts.append(cylinder(f"Motor{i}", (x, y, 0.045), 0.042, 0.055, metal, verts=20))
        parts.append(torus(f"Duct{i}", (x, y, 0.07), 0.13, 0.012, polymer))
        parts.append(cube(f"Rotor{i}", (x, y, 0.078), (0.15, 0.016, 0.003), polymer, 0.001))
        parts.append(cube(f"RotorB{i}", (x, y, 0.078), (0.016, 0.15, 0.003), polymer, 0.001))
    if assault:
        parts.append(cube("PulsePod", (0, 0.02, -0.10), (0.045, 0.09, 0.028), material("Pod", (0.75, 0.36, 0.12, 1), 0.25, 0.4), 0.006))
        parts.append(cylinder("PodEmitter", (0, 0.12, -0.10), 0.016, 0.04, metal, (1.5708, 0, 0), 16))
    uv_unwrap(parts)
    export_glb(out_path(filename))


if __name__ == "__main__":
    build_quad("recon_quadcopter.glb", False)
    build_quad("assault_quadcopter.glb", True)

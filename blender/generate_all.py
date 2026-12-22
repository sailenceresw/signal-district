"""Generate every Signal District hero GLB.

blender --background --python blender/generate_all.py
"""

import os
import sys

sys.path.append(os.path.dirname(__file__))

from generate_field_operator import build as build_operator  # noqa: E402
from generate_pulse_tagger import build as build_tagger  # noqa: E402
from generate_recon_quadcopter import build_quad  # noqa: E402
from generate_relay_node import build as build_node  # noqa: E402
from generate_relay_warden import build as build_warden  # noqa: E402
from generate_supply_crate import build as build_crate  # noqa: E402


def main() -> None:
    build_tagger()
    build_quad("recon_quadcopter.glb", False)
    build_quad("assault_quadcopter.glb", True)
    build_warden()
    build_node()
    build_crate()
    build_operator()


if __name__ == "__main__":
    main()

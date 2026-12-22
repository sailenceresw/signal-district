# Signal District Blender pipeline

Hero assets are authored as clean, UV-mapped, PBR `.glb` files. The web app loads anything placed in `public/models/` and falls back to procedural Three.js models when a file is missing.

## Generate with Blender

From the repository root:

```bash
blender --background --python blender/generate_all.py
```

Individual scripts:

```bash
blender --background --python blender/generate_pulse_tagger.py
blender --background --python blender/generate_recon_quadcopter.py
blender --background --python blender/generate_relay_warden.py
blender --background --python blender/generate_relay_node.py
blender --background --python blender/generate_supply_crate.py
blender --background --python blender/generate_field_operator.py
```

Each script writes into `public/models/`:

| File | Asset |
| --- | --- |
| `pulse_tagger.glb` | First-person pulse tagger |
| `recon_quadcopter.glb` | Recon survey drone |
| `assault_quadcopter.glb` | Assault quadcopter |
| `relay_warden.glb` | Relay Warden aerial platform |
| `street_relay_node.glb` | Street Relay Node cabinet |
| `field_supply_crate.glb` | Field Supply Crate |
| `field_operator.glb` | Ground tactical operator |

## Drop in custom exports

Export a glTF Binary (`.glb`) from Blender or any DCC tool using the filenames above and copy it into `public/models/`. Reload the app. `GLTFLoader` hot-swaps the matching hero asset automatically. No code change is required.

Keep units in meters, +Y up in Blender (the exporter converts to glTF Y-up), and apply transforms before export.

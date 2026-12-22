import * as THREE from "three";
import type { LoadoutState } from "../game/types";

function part(
  geo: THREE.BufferGeometry,
  color: number,
  extras: { emissive?: number; metalness?: number; roughness?: number; opacity?: number } = {},
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({
      color,
      emissive: extras.emissive ?? 0x000000,
      emissiveIntensity: extras.emissive ? 0.85 : 0,
      metalness: extras.metalness ?? 0.55,
      roughness: extras.roughness ?? 0.32,
      transparent: extras.opacity !== undefined,
      opacity: extras.opacity ?? 1,
    }),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = "weapon-attachment";
  return mesh;
}

export function attachWeaponParts(root: THREE.Group, box: THREE.Box3, loadout?: LoadoutState): void {
  const opticId = loadout?.attachments.optic ?? "reflex";
  const barrelId = loadout?.attachments.barrel ?? "ported-emitter";
  const coreId = loadout?.attachments.core ?? "stock-core";
  const gripId = loadout?.attachments.grip ?? "field-grip";
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const len = Math.max(0.12, size.z);
  const tall = Math.max(0.04, size.y);
  const wide = Math.max(0.03, size.x);
  const railY = box.max.y + tall * 0.08;
  const muzzleZ = box.max.z;
  const stockZ = box.min.z;

  const optic = new THREE.Group();
  optic.name = "attach-optic";
  if (opticId === "magnifier") {
    const scope = part(new THREE.CylinderGeometry(wide * 0.28, wide * 0.32, len * 0.28, 18), 0x1b222c, { metalness: 0.7 });
    scope.rotation.x = Math.PI / 2;
    scope.position.set(center.x, railY + tall * 0.22, center.z + len * 0.04);
    const glass = part(new THREE.CircleGeometry(wide * 0.22, 18), 0x7ec8ff, { opacity: 0.55, metalness: 0.1, roughness: 0.08 });
    glass.position.set(center.x, railY + tall * 0.22, center.z + len * 0.18);
    const ring = part(new THREE.TorusGeometry(wide * 0.24, wide * 0.04, 10, 20), 0xd97832, { emissive: 0xd97832 });
    ring.position.copy(glass.position);
    optic.add(scope, glass, ring);
  } else if (opticId === "iron-hood") {
    const front = part(new THREE.BoxGeometry(wide * 0.12, tall * 0.42, len * 0.03), 0xcfd6de, { metalness: 0.8 });
    front.position.set(center.x, railY + tall * 0.18, muzzleZ - len * 0.18);
    const rear = part(new THREE.BoxGeometry(wide * 0.42, tall * 0.28, len * 0.04), 0x2a313a);
    rear.position.set(center.x, railY + tall * 0.12, stockZ + len * 0.28);
    optic.add(front, rear);
  } else {
    const hood = part(new THREE.BoxGeometry(wide * 0.72, tall * 0.55, len * 0.16), 0x1a212b);
    hood.position.set(center.x, railY + tall * 0.28, center.z);
    const glass = part(new THREE.PlaneGeometry(wide * 0.5, tall * 0.38), 0x9fd4ff, { opacity: 0.5, metalness: 0.05, roughness: 0.05 });
    glass.position.set(center.x, railY + tall * 0.28, center.z + len * 0.085);
    const reticle = part(new THREE.SphereGeometry(Math.max(0.008, wide * 0.08), 12, 12), 0xff4a28, { emissive: 0xff4a28 });
    reticle.position.set(center.x, railY + tall * 0.28, center.z + len * 0.09);
    optic.add(hood, glass, reticle);
  }

  const barrel = new THREE.Group();
  barrel.name = "attach-barrel";
  if (barrelId === "long-bore") {
    const tube = part(new THREE.CylinderGeometry(wide * 0.16, wide * 0.18, len * 0.42, 16), 0x8d99a6, { metalness: 0.82 });
    tube.rotation.x = Math.PI / 2;
    tube.position.set(center.x, center.y + tall * 0.04, muzzleZ + len * 0.2);
    const tip = part(new THREE.CylinderGeometry(wide * 0.2, wide * 0.2, len * 0.06, 16), 0xd97832, { emissive: 0x8a4018 });
    tip.rotation.x = Math.PI / 2;
    tip.position.set(center.x, center.y + tall * 0.04, muzzleZ + len * 0.42);
    barrel.add(tube, tip);
  } else if (barrelId === "short-emitter") {
    const can = part(new THREE.CylinderGeometry(wide * 0.26, wide * 0.26, len * 0.2, 16), 0x2b333c, { metalness: 0.4, roughness: 0.55 });
    can.rotation.x = Math.PI / 2;
    can.position.set(center.x, center.y + tall * 0.04, muzzleZ + len * 0.1);
    barrel.add(can);
  } else {
    const brake = part(new THREE.CylinderGeometry(wide * 0.22, wide * 0.18, len * 0.14, 16), 0x3a4450, { metalness: 0.75 });
    brake.rotation.x = Math.PI / 2;
    brake.position.set(center.x, center.y + tall * 0.04, muzzleZ + len * 0.07);
    for (let i = 0; i < 3; i += 1) {
      const port = part(new THREE.BoxGeometry(wide * 0.08, tall * 0.12, len * 0.03), 0xf0d48a, { emissive: 0xc46a2d });
      port.position.set(center.x + wide * 0.22, center.y + tall * 0.04, muzzleZ + len * 0.03 + i * len * 0.035);
      barrel.add(port);
    }
    barrel.add(brake);
  }

  const core = new THREE.Group();
  core.name = "attach-core";
  const coreColor = coreId === "hot-core" ? 0xff6a1a : coreId === "cool-core" ? 0x3dccb0 : 0xc46a2d;
  const coreMesh = part(new THREE.BoxGeometry(wide * 0.7, tall * 0.18, len * 0.22), coreColor, {
    emissive: coreColor,
    metalness: 0.35,
  });
  coreMesh.position.set(center.x, box.min.y + tall * 0.42, center.z - len * 0.04);
  core.add(coreMesh);
  if (coreId === "cool-core") {
    for (let i = 0; i < 4; i += 1) {
      const vent = part(new THREE.BoxGeometry(wide * 0.78, tall * 0.04, len * 0.025), 0xb9fff0, { emissive: 0x3dccb0 });
      vent.position.set(center.x, center.y + tall * 0.18, center.z - len * 0.08 + i * len * 0.04);
      core.add(vent);
    }
  } else if (coreId === "hot-core") {
    const mag = part(new THREE.BoxGeometry(wide * 0.42, tall * 0.7, len * 0.12), 0xff8a3a, { emissive: 0xe06a1a });
    mag.position.set(center.x, box.min.y - tall * 0.18, center.z - len * 0.02);
    core.add(mag);
  }

  const grip = new THREE.Group();
  grip.name = "attach-grip";
  if (gripId === "angled-grip") {
    const angled = part(new THREE.BoxGeometry(wide * 0.28, tall * 0.7, len * 0.1), 0x2c333c);
    angled.position.set(center.x, box.min.y - tall * 0.22, center.z + len * 0.16);
    angled.rotation.x = 0.7;
    grip.add(angled);
  } else if (gripId === "stabil-grip") {
    const vert = part(new THREE.BoxGeometry(wide * 0.32, tall * 0.95, len * 0.1), 0x1f262e);
    vert.position.set(center.x, box.min.y - tall * 0.38, center.z + len * 0.14);
    const base = part(new THREE.BoxGeometry(wide * 0.5, tall * 0.12, len * 0.16), 0xd97832, { emissive: 0x8a4018 });
    base.position.set(center.x, box.min.y - tall * 0.82, center.z + len * 0.14);
    grip.add(vert, base);
  } else {
    const stub = part(new THREE.BoxGeometry(wide * 0.22, tall * 0.28, len * 0.08), 0x3a414a);
    stub.position.set(center.x, box.min.y - tall * 0.08, center.z + len * 0.12);
    grip.add(stub);
  }

  root.add(optic, barrel, core, grip);
}

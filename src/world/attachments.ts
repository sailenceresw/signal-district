import * as THREE from "three";
import type { LoadoutState } from "../game/types";

interface Seat {
  rail: THREE.Vector3;
  muzzle: THREE.Vector3;
  handguard: THREE.Vector3;
  receiver: THREE.Vector3;
  height: number;
  length: number;
  width: number;
}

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
      emissiveIntensity: extras.emissive ? 0.55 : 0,
      metalness: extras.metalness ?? 0.48,
      roughness: extras.roughness ?? 0.46,
      transparent: extras.opacity !== undefined,
      opacity: extras.opacity ?? 1,
    }),
  );
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = "weapon-attachment";
  return mesh;
}

function collectLocalPoints(model: THREE.Object3D, root: THREE.Object3D): THREE.Vector3[] {
  model.updateMatrixWorld(true);
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const points: THREE.Vector3[] = [];
  const vertex = new THREE.Vector3();
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const position = mesh.geometry.getAttribute("position");
    if (!position) return;
    const step = Math.max(1, Math.floor(position.count / 5000));
    for (let i = 0; i < position.count; i += step) {
      vertex.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv);
      points.push(vertex.clone());
    }
  });
  return points;
}

function centroid(points: THREE.Vector3[]): THREE.Vector3 {
  const next = new THREE.Vector3();
  if (!points.length) return next;
  for (const point of points) next.add(point);
  return next.multiplyScalar(1 / points.length);
}

function measureSeat(model: THREE.Object3D, root: THREE.Object3D, box: THREE.Box3): Seat {
  const points = collectLocalPoints(model, root);
  const size = box.getSize(new THREE.Vector3());
  const minZ = box.min.z;
  const maxZ = box.max.z;
  const len = Math.max(0.08, size.z);
  const height = Math.max(0.04, size.y);
  const width = Math.max(0.02, size.x);

  const tipBand = points.filter((point) => point.z >= maxZ - len * 0.035);
  const barrelTips = tipBand.filter((point) => point.y <= box.min.y + height * 0.7);
  const muzzlePts = barrelTips.length ? barrelTips : tipBand;
  const muzzle = muzzlePts.length ? centroid(muzzlePts) : new THREE.Vector3(0, box.min.y + height * 0.45, maxZ);
  muzzle.z = maxZ;

  const railBand = points.filter(
    (point) => point.z >= minZ + len * 0.32 && point.z <= minZ + len * 0.62 && point.y >= box.min.y + height * 0.72,
  );
  const railTop = railBand.length ? Math.max(...railBand.map((point) => point.y)) : box.max.y;
  const rail = railBand.length ? centroid(railBand) : new THREE.Vector3(muzzle.x, railTop, minZ + len * 0.46);
  rail.y = railTop;

  const guardBand = points.filter((point) => point.z >= minZ + len * 0.58 && point.z <= minZ + len * 0.8);
  const guardFloor = guardBand.length ? Math.min(...guardBand.map((point) => point.y)) : muzzle.y - height * 0.12;
  const guardPts = guardBand.filter((point) => point.y <= guardFloor + height * 0.08);
  const handguard = guardPts.length ? centroid(guardPts) : new THREE.Vector3(muzzle.x, guardFloor, minZ + len * 0.68);
  handguard.y = guardFloor;

  const receiverBand = points.filter(
    (point) => point.z >= minZ + len * 0.28 && point.z <= minZ + len * 0.5 && point.y >= box.min.y + height * 0.38 && point.y <= box.min.y + height * 0.7,
  );
  const receiver = receiverBand.length ? centroid(receiverBand) : new THREE.Vector3(rail.x, rail.y - height * 0.28, minZ + len * 0.4);

  return { rail, muzzle, handguard, receiver, height, length: len, width };
}

export function applyStudioFinish(model: THREE.Object3D, loadout?: LoadoutState): void {
  const opticId = loadout?.attachments.optic ?? "reflex";
  const barrelId = loadout?.attachments.barrel ?? "ported-emitter";
  const coreId = loadout?.attachments.core ?? "stock-core";
  const gripId = loadout?.attachments.grip ?? "field-grip";
  const coreColor = coreId === "hot-core" ? 0xc45a22 : coreId === "cool-core" ? 0x3a8f86 : 0x8a5a32;
  const gripTint = gripId === "angled-grip" ? 0x8a7354 : gripId === "stabil-grip" ? 0x2a3138 : 0x3a4148;
  const barrelMetal = barrelId === "long-bore" ? 0.82 : barrelId === "short-emitter" ? 0.28 : 0.62;
  const opticGlow = opticId === "magnifier" ? 0x4aa0c8 : opticId === "iron-hood" ? 0x000000 : 0xc45a22;

  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial;
      if (!std.isMeshStandardMaterial) continue;
      std.metalness = Math.min(0.9, Math.max(std.metalness, barrelMetal * 0.35));
      if (coreId !== "stock-core") {
        std.emissive = new THREE.Color(coreColor);
        std.emissiveIntensity = coreId === "hot-core" ? 0.16 : 0.1;
      }
      if (gripId !== "field-grip") {
        std.color.lerp(new THREE.Color(gripTint), 0.08);
      }
      if (opticGlow) {
        std.emissive.lerp(new THREE.Color(opticGlow), 0.04);
      }
      std.needsUpdate = true;
    }
  });
}

export function attachWeaponParts(root: THREE.Group, model: THREE.Object3D, box: THREE.Box3, loadout?: LoadoutState): void {
  const opticId = loadout?.attachments.optic ?? "reflex";
  const barrelId = loadout?.attachments.barrel ?? "ported-emitter";
  const coreId = loadout?.attachments.core ?? "stock-core";
  const gripId = loadout?.attachments.grip ?? "field-grip";
  const seat = measureSeat(model, root, box);
  const opticH = Math.min(seat.height * 0.13, Math.max(seat.height * 0.1, 0.018));
  const overlap = seat.height * 0.03;
  const muzzleR = Math.max(0.007, seat.width * 0.16);

  const optic = new THREE.Group();
  optic.name = "attach-optic";
  const railBase = part(new THREE.BoxGeometry(seat.width * 0.34, seat.height * 0.025, seat.length * 0.12), 0x1a1f26, {
    metalness: 0.55,
    roughness: 0.4,
  });
  railBase.position.set(seat.rail.x, seat.rail.y - overlap * 0.35, seat.rail.z);
  optic.add(railBase);

  if (opticId === "magnifier") {
    const scope = part(new THREE.CylinderGeometry(opticH * 0.42, opticH * 0.46, seat.length * 0.16, 16), 0x1b222c, {
      metalness: 0.7,
      roughness: 0.28,
    });
    scope.rotation.x = Math.PI / 2;
    scope.position.set(seat.rail.x, seat.rail.y + opticH * 0.42 - overlap, seat.rail.z);
    const glass = part(new THREE.CircleGeometry(opticH * 0.32, 16), 0x7ec8ff, { opacity: 0.55, metalness: 0.08, roughness: 0.08 });
    glass.position.set(seat.rail.x, seat.rail.y + opticH * 0.42 - overlap, seat.rail.z + seat.length * 0.082);
    optic.add(scope, glass);
  } else if (opticId === "iron-hood") {
    const front = part(new THREE.BoxGeometry(seat.width * 0.08, opticH * 0.85, seat.length * 0.018), 0xc5ced6, { metalness: 0.75 });
    front.position.set(seat.rail.x, seat.rail.y + opticH * 0.28 - overlap, seat.muzzle.z - seat.length * 0.16);
    const rear = part(new THREE.BoxGeometry(seat.width * 0.28, opticH * 0.55, seat.length * 0.02), 0x2a313a);
    rear.position.set(seat.rail.x, seat.rail.y + opticH * 0.18 - overlap, seat.rail.z - seat.length * 0.08);
    optic.add(front, rear);
  } else {
    const hood = part(new THREE.BoxGeometry(seat.width * 0.38, opticH, seat.length * 0.1), 0x1a212b, { roughness: 0.38 });
    hood.position.set(seat.rail.x, seat.rail.y + opticH * 0.42 - overlap, seat.rail.z);
    const glass = part(new THREE.PlaneGeometry(seat.width * 0.26, opticH * 0.62), 0x9fd4ff, {
      opacity: 0.42,
      metalness: 0.04,
      roughness: 0.06,
    });
    glass.position.set(seat.rail.x, seat.rail.y + opticH * 0.42 - overlap, seat.rail.z + seat.length * 0.052);
    const reticle = part(new THREE.SphereGeometry(Math.max(0.0035, seat.width * 0.035), 10, 10), 0xff4a28, { emissive: 0xff4a28 });
    reticle.position.copy(glass.position);
    optic.add(hood, glass, reticle);
  }

  const barrel = new THREE.Group();
  barrel.name = "attach-barrel";
  if (barrelId === "long-bore") {
    const tubeLen = seat.length * 0.16;
    const tube = part(new THREE.CylinderGeometry(muzzleR * 0.88, muzzleR * 0.94, tubeLen, 14), 0x8d99a6, { metalness: 0.82, roughness: 0.26 });
    tube.rotation.x = Math.PI / 2;
    tube.position.set(seat.muzzle.x, seat.muzzle.y, seat.muzzle.z + tubeLen * 0.18);
    barrel.add(tube);
  } else if (barrelId === "short-emitter") {
    const canLen = seat.length * 0.11;
    const can = part(new THREE.CylinderGeometry(muzzleR * 1.22, muzzleR * 1.22, canLen, 14), 0x2b333c, {
      metalness: 0.35,
      roughness: 0.58,
    });
    can.rotation.x = Math.PI / 2;
    can.position.set(seat.muzzle.x, seat.muzzle.y, seat.muzzle.z + canLen * 0.16);
    barrel.add(can);
  } else {
    const brakeLen = seat.length * 0.07;
    const brake = part(new THREE.CylinderGeometry(muzzleR * 1.08, muzzleR * 0.96, brakeLen, 14), 0x3a4450, { metalness: 0.74 });
    brake.rotation.x = Math.PI / 2;
    brake.position.set(seat.muzzle.x, seat.muzzle.y, seat.muzzle.z + brakeLen * 0.12);
    barrel.add(brake);
  }

  const core = new THREE.Group();
  core.name = "attach-core";
  const coreColor = coreId === "hot-core" ? 0xd97832 : coreId === "cool-core" ? 0x3dccb0 : 0xa56a38;
  const strip = part(new THREE.BoxGeometry(seat.width * 0.08, seat.height * 0.035, seat.length * 0.16), coreColor, {
    emissive: coreColor,
    metalness: 0.42,
    roughness: 0.34,
  });
  strip.position.set(seat.receiver.x + seat.width * 0.42, seat.receiver.y, seat.receiver.z);
  core.add(strip);

  const grip = new THREE.Group();
  grip.name = "attach-grip";
  const gripH = seat.height * (gripId === "stabil-grip" ? 0.22 : gripId === "angled-grip" ? 0.16 : 0.1);
  const gripMesh = part(
    new THREE.BoxGeometry(seat.width * 0.22, gripH, seat.length * 0.055),
    gripId === "angled-grip" ? 0x6f5b43 : 0x2a3138,
    { metalness: 0.12, roughness: 0.72 },
  );
  gripMesh.position.set(seat.handguard.x, seat.handguard.y - gripH * 0.5 + overlap, seat.handguard.z);
  if (gripId === "angled-grip") gripMesh.rotation.x = 0.55;
  grip.add(gripMesh);

  root.add(optic, barrel, core, grip);
}

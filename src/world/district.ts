import * as THREE from "three";
import type { Aabb, CoverPoint, RelayNodeState } from "../game/types";
import {
  createAcUnit,
  createBench,
  createBollard,
  createBusShelter,
  createCar,
  createJerseyBarrier,
  createPlanter,
  createStreetLamp,
  createTree,
  createUtilityBox,
} from "./heroes";
import type { WorldMaterials } from "./materials";
import { mergeStaticMeshes } from "./merge";

export const DISTRICT_HALF = 108;
export const STREET = 14;
export const BLOCK = 52;

export interface DistrictBuild {
  group: THREE.Group;
  colliders: Aabb[];
  shotBlockers: THREE.Object3D[];
  coverPoints: CoverPoint[];
  nodes: RelayNodeState[];
  crateSpots: Array<{ x: number; z: number }>;
  spawn: { x: number; z: number; yaw: number };
}

function addCollider(
  list: Aabb[],
  x: number,
  z: number,
  w: number,
  d: number,
  height: number,
  blocksShot: boolean,
): void {
  list.push({
    minX: x - w / 2,
    maxX: x + w / 2,
    minZ: z - d / 2,
    maxZ: z + d / 2,
    height,
    blocksShot,
  });
}

function addFacadeWindows(
  group: THREE.Group,
  mats: WorldMaterials,
  width: number,
  height: number,
  px: number,
  pz: number,
  ry: number,
): void {
  const cols = Math.max(2, Math.floor(width / 2.4));
  const rows = Math.max(2, Math.floor((height - 4.4) / 2.6));
  const recessMat = mats.darkMetal;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const lx = -width * 0.38 + ((col + 0.5) / cols) * width * 0.76;
      const ly = 4.1 + row * 2.45;
      const recess = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.35, 0.22), recessMat);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.82, 1.08), mats.windows);
      recess.position.set(lx, ly, -0.04);
      glass.position.set(lx, ly, 0.08);
      const holder = new THREE.Group();
      holder.position.set(px, 0, pz);
      holder.rotation.y = ry;
      holder.add(recess, glass);
      group.add(holder);
    }
  }
}

function building(
  mats: WorldMaterials,
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  brick: boolean,
): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), brick ? mats.brick : mats.stucco);
  body.position.set(0, h / 2, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  addFacadeWindows(g, mats, w, h, 0, d / 2 + 0.02, 0);
  addFacadeWindows(g, mats, w, h, 0, -d / 2 - 0.02, Math.PI);
  addFacadeWindows(g, mats, d, h, w / 2 + 0.02, 0, Math.PI / 2);
  addFacadeWindows(g, mats, d, h, -w / 2 - 0.02, 0, -Math.PI / 2);
  const shop = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 2.5, 0.16), mats.darkMetal);
  shop.position.set(0, 1.45, d / 2 + 0.02);
  g.add(shop);
  const shopGlass = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.66, 2.2), mats.glass);
  shopGlass.position.set(0, 1.45, d / 2 + 0.12);
  g.add(shopGlass);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74, 0.08, 0.7), mats.polymerOrange);
  awning.position.set(0, 2.85, d / 2 + 0.28);
  awning.castShadow = true;
  g.add(awning);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.28, d + 0.3), mats.concrete);
  roof.position.y = h + 0.1;
  roof.castShadow = true;
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.55, 0.18, d + 0.55), mats.concrete);
  ledge.position.y = h + 0.28;
  ledge.castShadow = true;
  g.add(body, roof, ledge);
  const ac = createAcUnit(mats);
  ac.position.set(w * 0.2, h + 0.38, d * 0.15);
  g.add(ac);
  const acB = createAcUnit(mats);
  acB.position.set(-w * 0.22, h + 0.38, -d * 0.12);
  acB.rotation.y = 0.6;
  g.add(acB);
  g.position.set(x, 0, z);
  return g;
}

function roadStrip(mats: WorldMaterials, x: number, z: number, w: number, d: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.asphalt);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, 0.01, z);
  mesh.receiveShadow = true;
  return mesh;
}

export function buildDistrict(mats: WorldMaterials): DistrictBuild {
  const group = new THREE.Group();
  group.name = "district";
  const colliders: Aabb[] = [];
  const shotBlockers: THREE.Object3D[] = [];
  const coverPoints: CoverPoint[] = [];
  const crateSpots: Array<{ x: number; z: number }> = [];

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(DISTRICT_HALF * 2.4, DISTRICT_HALF * 2.4), mats.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  const asphaltPad = new THREE.Mesh(new THREE.PlaneGeometry(DISTRICT_HALF * 2.05, DISTRICT_HALF * 2.05), mats.asphalt);
  asphaltPad.rotation.x = -Math.PI / 2;
  asphaltPad.position.y = 0.005;
  asphaltPad.receiveShadow = true;
  group.add(asphaltPad);

  const blockCenters = [-BLOCK - STREET, 0, BLOCK + STREET];
  for (const cx of blockCenters) {
    for (const cz of blockCenters) {
      const sidewalk = new THREE.Mesh(new THREE.BoxGeometry(BLOCK, 0.12, BLOCK), mats.concrete);
      sidewalk.position.set(cx, 0.06, cz);
      sidewalk.receiveShadow = true;
      group.add(sidewalk);

      const isPlaza = cx === 0 && cz === 0;
      const isPark = cx === -BLOCK - STREET && cz === BLOCK + STREET;
      if (isPlaza) {
        const plaza = new THREE.Mesh(new THREE.CircleGeometry(16, 32), mats.concrete);
        plaza.rotation.x = -Math.PI / 2;
        plaza.position.set(0, 0.13, 0);
        plaza.receiveShadow = true;
        group.add(plaza);
        for (let i = 0; i < 8; i += 1) {
          const a = (i / 8) * Math.PI * 2;
          const tree = createTree(mats, 1.05);
          tree.position.set(Math.cos(a) * 11, 0.12, Math.sin(a) * 11);
          group.add(tree);
          addCollider(colliders, tree.position.x, tree.position.z, 0.6, 0.6, 3, true);
        }
        for (const [bx, bz] of [
          [-6, 0],
          [6, 0],
          [0, -6],
          [0, 6],
        ] as Array<[number, number]>) {
          const bench = createBench(mats);
          bench.position.set(bx, 0.12, bz);
          bench.rotation.y = Math.atan2(bx, bz);
          group.add(bench);
        }
      } else if (isPark) {
        const lawn = new THREE.Mesh(new THREE.PlaneGeometry(BLOCK - 6, BLOCK - 6), mats.grass);
        lawn.rotation.x = -Math.PI / 2;
        lawn.position.set(cx, 0.13, cz);
        group.add(lawn);
        for (let i = 0; i < 7; i += 1) {
          const tree = createTree(mats, 0.9 + (i % 3) * 0.12);
          const tx = cx - 14 + (i % 4) * 9;
          const tz = cz - 12 + Math.floor(i / 4) * 14;
          tree.position.set(tx, 0.12, tz);
          group.add(tree);
          addCollider(colliders, tx, tz, 0.55, 0.55, 3, true);
        }
        const bench = createBench(mats);
        bench.position.set(cx, 0.12, cz);
        group.add(bench);
      } else {
        const specs: Array<[number, number, number, number, number, boolean]> = [
          [cx - 14, cz - 14, 16, 14, 14 + ((cx + cz) % 7), true],
          [cx + 13, cz - 13, 15, 16, 18, false],
          [cx - 12, cz + 14, 18, 13, 11, false],
          [cx + 14, cz + 13, 14, 15, 16 + (Math.abs(cx) % 5), true],
        ];
        for (const [bx, bz, w, d, h, brick] of specs) {
          const b = building(mats, bx, bz, w, d, h, brick);
          group.add(b);
          addCollider(colliders, bx, bz, w, d, h, true);
          shotBlockers.push(b);
          coverPoints.push({
            id: `corner-${bx}-${bz}`,
            x: bx + w / 2 + 1.1,
            z: bz + d / 2 + 1.1,
            peekX: bx + w / 2 + 1.8,
            peekZ: bz + d / 2 + 0.2,
            kind: "corner",
          });
        }
      }
    }
  }

  for (const c of blockCenters) {
    group.add(roadStrip(mats, c, 0, STREET - 1, DISTRICT_HALF * 2));
    group.add(roadStrip(mats, 0, c, DISTRICT_HALF * 2, STREET - 1));
  }

  const paint = (x: number, z: number, w: number, d: number): void => {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.roadPaint);
    line.rotation.x = -Math.PI / 2;
    line.position.set(x, 0.02, z);
    group.add(line);
  };
  for (let z = -90; z <= 90; z += 8) {
    paint(0, z, 0.18, 3.2);
    paint(-BLOCK - STREET, z, 0.18, 3.2);
    paint(BLOCK + STREET, z, 0.18, 3.2);
  }
  for (let x = -90; x <= 90; x += 8) {
    paint(x, 0, 3.2, 0.18);
  }

  const crosswalk = (x: number, z: number, alongX: boolean): void => {
    for (let i = -3; i <= 3; i += 1) {
      const stripe = new THREE.Mesh(
        new THREE.PlaneGeometry(alongX ? 0.45 : 3.4, alongX ? 3.4 : 0.45),
        mats.crosswalk,
      );
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(alongX ? x + i * 0.7 : x, 0.025, alongX ? z : z + i * 0.7);
      group.add(stripe);
    }
  };
  crosswalk(0, STREET / 2 + 1, true);
  crosswalk(0, -STREET / 2 - 1, true);
  crosswalk(STREET / 2 + 1, 0, false);
  crosswalk(-STREET / 2 - 1, 0, false);

  let carIndex = 0;
  const parkCar = (x: number, z: number, yaw: number): void => {
    const car = createCar(mats, carIndex);
    carIndex += 1;
    car.position.set(x, 0, z);
    car.rotation.y = yaw;
    group.add(car);
    shotBlockers.push(car);
    const alongZ = Math.abs(Math.sin(yaw)) < 0.5;
    addCollider(colliders, x, z, alongZ ? 1.9 : 4.3, alongZ ? 4.3 : 1.9, 1.4, true);
    coverPoints.push({
      id: `car-${x}-${z}`,
      x: x + (alongZ ? 1.5 : 0),
      z: z + (alongZ ? 0 : 1.5),
      peekX: x + (alongZ ? 1.7 : 0.8),
      peekZ: z + (alongZ ? 0.8 : 1.7),
      kind: "car",
    });
  };

  parkCar(-8.2, 28, 0);
  parkCar(8.2, 34, Math.PI);
  parkCar(-8.2, -30, 0);
  parkCar(8.2, -24, Math.PI);
  parkCar(30, 8.2, Math.PI / 2);
  parkCar(36, -8.2, -Math.PI / 2);
  parkCar(-32, 8.2, Math.PI / 2);
  parkCar(-26, -8.2, -Math.PI / 2);
  parkCar(BLOCK + STREET - 8, 22, 0);
  parkCar(-(BLOCK + STREET) + 8, -18, Math.PI);

  const placeBarrier = (x: number, z: number, yaw: number): void => {
    const barrier = createJerseyBarrier(mats);
    barrier.position.set(x, 0, z);
    barrier.rotation.y = yaw;
    group.add(barrier);
    shotBlockers.push(barrier);
    addCollider(colliders, x, z, yaw === 0 ? 2.2 : 0.6, yaw === 0 ? 0.6 : 2.2, 1.0, true);
    coverPoints.push({
      id: `bar-${x}-${z}`,
      x: x + Math.sin(yaw) * 0.9,
      z: z + Math.cos(yaw) * 0.9,
      peekX: x + Math.sin(yaw) * 1.2 + 0.6,
      peekZ: z + Math.cos(yaw) * 1.2,
      kind: "barrier",
    });
  };
  placeBarrier(-4, 18, 0);
  placeBarrier(5, -16, 0);
  placeBarrier(18, 4, Math.PI / 2);
  placeBarrier(-17, -3, Math.PI / 2);
  placeBarrier(0, 42, 0);
  placeBarrier(42, 0, Math.PI / 2);

  const placePlanter = (x: number, z: number): void => {
    const planter = createPlanter(mats);
    planter.position.set(x, 0.12, z);
    group.add(planter);
    shotBlockers.push(planter);
    addCollider(colliders, x, z, 1.3, 1.3, 1.2, true);
    coverPoints.push({
      id: `planter-${x}-${z}`,
      x: x + 1.1,
      z,
      peekX: x + 1.3,
      peekZ: z + 0.5,
      kind: "planter",
    });
  };
  placePlanter(10, 10);
  placePlanter(-10, 10);
  placePlanter(10, -10);
  placePlanter(-10, -10);
  placePlanter(BLOCK + 6, BLOCK + 6);

  const shelter = createBusShelter(mats);
  shelter.position.set(12, 0.12, BLOCK + STREET - 4);
  group.add(shelter);
  shotBlockers.push(shelter);
  addCollider(colliders, 12, BLOCK + STREET - 4, 2.9, 1.3, 2.4, true);
  coverPoints.push({
    id: "shelter-north",
    x: 12,
    z: BLOCK + STREET - 5.4,
    peekX: 13.4,
    peekZ: BLOCK + STREET - 4.2,
    kind: "shelter",
  });

  const utilSpots: Array<[number, number]> = [
    [7, 24],
    [-7, -22],
    [24, -7],
    [-23, 7],
    [BLOCK + STREET + 6, 10],
  ];
  for (const [x, z] of utilSpots) {
    const box = createUtilityBox(mats);
    box.position.set(x, 0.12, z);
    group.add(box);
    shotBlockers.push(box);
    addCollider(colliders, x, z, 0.75, 0.45, 1.2, true);
    coverPoints.push({
      id: `util-${x}-${z}`,
      x: x + 0.8,
      z,
      peekX: x + 1,
      peekZ: z + 0.4,
      kind: "utility",
    });
  }

  for (let i = -2; i <= 2; i += 1) {
    const lampA = createStreetLamp(mats);
    lampA.position.set(STREET / 2 + 1.4, 0.12, i * 28);
    group.add(lampA);
    const lampB = createStreetLamp(mats);
    lampB.position.set(-STREET / 2 - 1.4, 0.12, i * 28 + 10);
    lampB.rotation.y = Math.PI;
    group.add(lampB);
    const lampC = createStreetLamp(mats);
    lampC.position.set(BLOCK + STREET / 2 + 1.2, 0.12, i * 24);
    group.add(lampC);
    const lampD = createStreetLamp(mats);
    lampD.position.set(-(BLOCK + STREET / 2 + 1.2), 0.12, i * 24 + 8);
    lampD.rotation.y = Math.PI;
    group.add(lampD);
  }

  const curbPaint = (x: number, z: number, w: number, d: number): void => {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mats.curb);
    line.rotation.x = -Math.PI / 2;
    line.position.set(x, 0.03, z);
    group.add(line);
  };
  curbPaint(STREET / 2 + 0.35, 0, 0.18, DISTRICT_HALF * 1.8);
  curbPaint(-STREET / 2 - 0.35, 0, 0.18, DISTRICT_HALF * 1.8);
  curbPaint(0, STREET / 2 + 0.35, DISTRICT_HALF * 1.8, 0.18);
  curbPaint(0, -STREET / 2 - 0.35, DISTRICT_HALF * 1.8, 0.18);

  for (let i = -4; i <= 4; i += 1) {
    const bollard = createBollard(mats);
    bollard.position.set(i * 1.3, 0.12, STREET / 2 + 2.4);
    group.add(bollard);
  }

  const nodes: RelayNodeState[] = [
    { id: "A", label: "Node A", x: 0, z: 26, owner: "neutral", progress: 0, contested: false },
    { id: "B", label: "Node B", x: -BLOCK - STREET, z: 0, owner: "neutral", progress: 0, contested: false },
    { id: "C", label: "Node C", x: BLOCK + STREET, z: 0, owner: "neutral", progress: 0, contested: false },
    { id: "D", label: "Node D", x: 0, z: -BLOCK - STREET, owner: "neutral", progress: 0, contested: false },
    { id: "P", label: "Plaza Node", x: 0, z: 0, owner: "neutral", progress: 0, contested: false },
  ];

  crateSpots.push(
    { x: 16, z: 20 },
    { x: -20, z: 14 },
    { x: 22, z: -18 },
    { x: -18, z: -24 },
    { x: 8, z: -40 },
  );

  addCollider(colliders, 0, DISTRICT_HALF + 4, DISTRICT_HALF * 2.4, 4, 8, true);
  addCollider(colliders, 0, -DISTRICT_HALF - 4, DISTRICT_HALF * 2.4, 4, 8, true);
  addCollider(colliders, DISTRICT_HALF + 4, 0, 4, DISTRICT_HALF * 2.4, 8, true);
  addCollider(colliders, -DISTRICT_HALF - 4, 0, 4, DISTRICT_HALF * 2.4, 8, true);

  mergeStaticMeshes(group);

  return {
    group,
    colliders,
    shotBlockers,
    coverPoints,
    nodes,
    crateSpots,
    spawn: { x: 2.2, z: 38, yaw: Math.PI },
  };
}

export function resolveCollision(x: number, z: number, radius: number, colliders: Aabb[]): { x: number; z: number } {
  let nx = x;
  let nz = z;
  for (const box of colliders) {
    const nearestX = Math.max(box.minX, Math.min(nx, box.maxX));
    const nearestZ = Math.max(box.minZ, Math.min(nz, box.maxZ));
    const dx = nx - nearestX;
    const dz = nz - nearestZ;
    const distSq = dx * dx + dz * dz;
    if (distSq < radius * radius) {
      if (distSq < 1e-6) {
        const left = Math.abs(nx - box.minX);
        const right = Math.abs(box.maxX - nx);
        const top = Math.abs(nz - box.minZ);
        const bot = Math.abs(box.maxZ - nz);
        const m = Math.min(left, right, top, bot);
        if (m === left) nx = box.minX - radius;
        else if (m === right) nx = box.maxX + radius;
        else if (m === top) nz = box.minZ - radius;
        else nz = box.maxZ + radius;
      } else {
        const dist = Math.sqrt(distSq);
        const push = (radius - dist) / dist;
        nx += dx * push;
        nz += dz * push;
      }
    }
  }
  const limit = DISTRICT_HALF - 1;
  nx = Math.max(-limit, Math.min(limit, nx));
  nz = Math.max(-limit, Math.min(limit, nz));
  return { x: nx, z: nz };
}

export function segmentHitsCover(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  colliders: Aabb[],
): boolean {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  for (const box of colliders) {
    if (!box.blocksShot) {
      continue;
    }
    let tMin = 0;
    let tMax = 1;
    const slabs: Array<[number, number, number, number]> = [
      [ax, dx, box.minX, box.maxX],
      [ay, dy, 0, box.height],
      [az, dz, box.minZ, box.maxZ],
    ];
    let hit = true;
    for (const [origin, delta, min, max] of slabs) {
      if (Math.abs(delta) < 1e-8) {
        if (origin < min || origin > max) {
          hit = false;
          break;
        }
        continue;
      }
      let t1 = (min - origin) / delta;
      let t2 = (max - origin) / delta;
      if (t1 > t2) {
        const swap = t1;
        t1 = t2;
        t2 = swap;
      }
      tMin = Math.max(tMin, t1);
      tMax = Math.min(tMax, t2);
      if (tMin > tMax) {
        hit = false;
        break;
      }
    }
    if (hit && tMax >= 0.02 && tMin <= 0.98) {
      return true;
    }
  }
  return false;
}

export function pointInCover(x: number, z: number, colliders: Aabb[]): boolean {
  for (const box of colliders) {
    if (!box.blocksShot || box.height > 4) {
      continue;
    }
    const pad = 1.35;
    if (x > box.minX - pad && x < box.maxX + pad && z > box.minZ - pad && z < box.maxZ + pad) {
      return true;
    }
  }
  return false;
}

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { LoadoutState, SkinId } from "../game/types";
import { skinAccent } from "../game/types";
import type { WorldMaterials } from "./materials";

function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

function rbox(w: number, h: number, d: number, r = 0.012): THREE.BufferGeometry {
  return new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w * 0.45, h * 0.45, d * 0.45));
}

export interface TaggerView {
  root: THREE.Group;
  muzzle: THREE.Object3D;
  optic: THREE.Object3D;
  heatBar: THREE.Mesh;
  flash: THREE.Mesh;
}

export function createTagger(mats: WorldMaterials, skin: SkinId, weaponId: string, loadout?: LoadoutState): TaggerView {
  const root = new THREE.Group();
  root.name = "pulse-tagger";
  const accent = new THREE.MeshStandardMaterial({
    color: skinAccent(skin),
    roughness: 0.34,
    metalness: 0.42,
    map: mats.polymerOrange.map,
    normalMap: mats.polymerOrange.normalMap,
    roughnessMap: mats.polymerOrange.roughnessMap,
    envMapIntensity: 1.1,
  });
  const opticId = loadout?.attachments.optic ?? "reflex";
  const barrelId = loadout?.attachments.barrel ?? "ported-emitter";
  const coreId = loadout?.attachments.core ?? "stock-core";
  const gripId = loadout?.attachments.grip ?? "field-grip";

  const bodyLen =
    weaponId === "longbow" ? 0.78 : weaponId === "ghost" ? 0.66 : weaponId === "titan" ? 0.62 : weaponId === "kestrel" ? 0.56 : weaponId === "atlas" ? 0.52 : weaponId === "spectre" ? 0.36 : weaponId === "kobra" ? 0.22 : 0.42;
  const barrelLen =
    barrelId === "long-bore" ? 0.4 : barrelId === "short-emitter" ? 0.16 : weaponId === "longbow" ? 0.46 : weaponId === "kobra" ? 0.12 : weaponId === "kestrel" ? 0.3 : 0.24;

  const receiver = mesh(rbox(0.078, 0.112, bodyLen, 0.014), mats.fieldPolymer, 0, 0, -bodyLen * 0.32);
  const upper = mesh(rbox(0.062, 0.036, bodyLen * 0.82, 0.008), mats.darkMetal, 0, 0.062, -bodyLen * 0.3);
  const rail = mesh(rbox(0.028, 0.014, bodyLen * 0.72, 0.003), mats.metal, 0, 0.086, -bodyLen * 0.28);
  for (let i = 0; i < 7; i += 1) {
    root.add(mesh(rbox(0.03, 0.008, 0.01, 0.002), mats.darkMetal, 0, 0.096, -0.04 - i * 0.028));
  }
  const handguard = mesh(rbox(0.07, 0.07, 0.16, 0.01), mats.fieldPolymer, 0, 0.01, -bodyLen - 0.02);
  const port = mesh(rbox(0.012, 0.028, 0.07, 0.003), mats.darkMetal, 0.04, 0.03, -bodyLen * 0.22);
  const charge = mesh(rbox(0.018, 0.012, 0.04, 0.003), mats.metal, -0.04, 0.05, -0.02);
  const guard = mesh(new THREE.TorusGeometry(0.018, 0.004, 8, 16, Math.PI), mats.darkMetal, 0, -0.055, -0.05);
  guard.rotation.x = Math.PI / 2;
  root.add(port, charge, guard);
  const shroud = mesh(new THREE.CylinderGeometry(0.026, 0.028, barrelLen * 0.55, 24), mats.darkMetal, 0, 0.02, -bodyLen - barrelLen * 0.28);
  shroud.rotation.x = Math.PI / 2;
  const barrel = mesh(new THREE.CylinderGeometry(0.014, 0.016, barrelLen, 24), mats.metal, 0, 0.02, -bodyLen - barrelLen * 0.55);
  barrel.rotation.x = Math.PI / 2;
  if (barrelId === "ported-emitter") {
    for (let i = 0; i < 4; i += 1) {
      const port = mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.03, 10), mats.darkMetal, 0.02, 0.02, -bodyLen - 0.08 - i * 0.03);
      port.rotation.z = Math.PI / 2;
      root.add(port);
    }
  }
  const emitter = mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.048, 24), accent, 0, 0.02, -bodyLen - barrelLen - 0.02);
  emitter.rotation.x = Math.PI / 2;
  const muzzleRing = mesh(new THREE.TorusGeometry(0.02, 0.004, 10, 24), mats.metal, 0, 0.02, -bodyLen - barrelLen - 0.046);
  const grip = mesh(rbox(0.042, gripId === "stabil-grip" ? 0.16 : 0.14, 0.058, 0.01), mats.fieldPolymer, 0, -0.1, -0.03);
  grip.rotation.x = gripId === "angled-grip" ? 0.42 : 0.22;
  if (gripId === "stabil-grip") {
    root.add(mesh(rbox(0.05, 0.03, 0.08, 0.006), mats.darkMetal, 0, -0.17, -0.02));
  }
  const mag = mesh(rbox(0.038, 0.13, 0.068, 0.008), mats.darkMetal, 0, -0.12, -0.16);
  const stock = mesh(rbox(0.05, 0.078, weaponId === "atlas" ? 0.22 : 0.16, 0.01), mats.fieldPolymer, 0, -0.008, 0.14);
  const pad = mesh(rbox(0.054, 0.09, 0.028, 0.008), mats.rubber, 0, -0.01, 0.24);
  const latch = mesh(rbox(0.012, 0.018, 0.04, 0.003), accent, 0.042, 0.02, -0.02);
  const stripe = mesh(rbox(0.08, 0.016, bodyLen * 0.46, 0.004), accent, 0, 0.018, -bodyLen * 0.28);

  const coreGlow = mesh(
    rbox(0.05, 0.018, 0.08, 0.004),
    new THREE.MeshStandardMaterial({
      color: coreId === "hot-core" ? 0xe06a1a : coreId === "cool-core" ? 0x7dcea0 : 0xc46a2d,
      emissive: coreId === "hot-core" ? 0xe06a1a : coreId === "cool-core" ? 0x3d8f68 : 0x8a4018,
      emissiveIntensity: coreId === "stock-core" ? 0.25 : 0.7,
      roughness: 0.35,
      metalness: 0.2,
    }),
    0,
    0.0,
    -0.08,
  );
  if (coreId === "cool-core") {
    for (let i = 0; i < 4; i += 1) {
      root.add(mesh(rbox(0.054, 0.006, 0.01, 0.002), mats.metal, 0, 0.03, -0.05 - i * 0.018));
    }
  }

  const optic = new THREE.Group();
  if (opticId === "magnifier") {
    optic.add(mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.09, 20), mats.darkMetal, 0, 0.12, -0.12));
    optic.children[0].rotation.x = Math.PI / 2;
    optic.add(
      mesh(
        new THREE.CircleGeometry(0.018, 24),
        new THREE.MeshPhysicalMaterial({ color: 0x9ec4d8, roughness: 0.04, metalness: 0, transmission: 0.7, transparent: true, opacity: 0.45 }),
        0,
        0.12,
        -0.074,
      ),
    );
  } else if (opticId === "iron-hood") {
    optic.add(mesh(rbox(0.01, 0.028, 0.01, 0.002), mats.metal, 0, 0.11, -0.2));
    optic.add(mesh(rbox(0.028, 0.02, 0.008, 0.002), mats.darkMetal, 0, 0.108, -0.04));
  } else {
    const hood = mesh(rbox(0.052, 0.046, 0.07, 0.006), mats.darkMetal, 0, 0.118, -0.12);
    const glass = mesh(
      new THREE.PlaneGeometry(0.038, 0.03),
      new THREE.MeshPhysicalMaterial({
        color: 0xb9d4e6,
        roughness: 0.03,
        metalness: 0,
        transmission: 0.82,
        transparent: true,
        opacity: 0.38,
        thickness: 0.01,
      }),
      0,
      0.118,
      -0.084,
    );
    const reticle = mesh(
      new THREE.SphereGeometry(0.0045, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xff4a28 }),
      0,
      0.118,
      -0.083,
    );
    const ring = mesh(
      new THREE.RingGeometry(0.007, 0.009, 20),
      new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
      0,
      0.118,
      -0.0825,
    );
    optic.add(hood, glass, reticle, ring);
  }

  const heatBar = mesh(
    rbox(0.05, 0.008, 0.012, 0.002),
    new THREE.MeshBasicMaterial({ color: 0x7dcea0 }),
    0.0,
    0.046,
    -0.02,
  );
  const flash = mesh(
    new THREE.SphereGeometry(0.03, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xffe0a8, transparent: true, opacity: 0 }),
    0,
    0.02,
    -bodyLen - barrelLen - 0.07,
  );
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, 0.02, -bodyLen - barrelLen - 0.05);

  root.add(receiver, upper, rail, handguard, shroud, barrel, emitter, muzzleRing, grip, mag, stock, pad, latch, stripe, coreGlow, optic, heatBar, flash, muzzle);
  root.scale.setScalar(1.22);
  return { root, muzzle, optic, heatBar, flash };
}

export interface DroneView {
  root: THREE.Group;
  rotors: THREE.Object3D[];
  lens: THREE.Mesh;
}

export function createDrone(mats: WorldMaterials, assault: boolean): DroneView {
  const root = new THREE.Group();
  root.name = assault ? "assault-quad" : "recon-quad";
  const darkCarbon = new THREE.MeshStandardMaterial({
    color: 0x1a1d20,
    map: mats.carbon.map,
    normalMap: mats.carbon.normalMap,
    roughnessMap: mats.carbon.roughnessMap,
    metalness: 0.55,
    roughness: 0.36,
    envMapIntensity: 1.15,
  });
  const chassis = mesh(rbox(0.34, 0.09, 0.38, 0.03), darkCarbon, 0, 0.01, 0);
  const canopy = mesh(rbox(0.24, 0.04, 0.26, 0.016), mats.darkMetal, 0, 0.07, 0.01);
  const belly = mesh(rbox(0.2, 0.06, 0.22, 0.016), mats.polymerGrey, 0, -0.06, 0);
  const stripe = mesh(rbox(0.36, 0.018, 0.07, 0.004), mats.hazard, 0, 0.078, 0);
  const led = mesh(
    new THREE.TorusGeometry(0.11, 0.008, 10, 28),
    new THREE.MeshStandardMaterial({ color: 0x3dcc78, emissive: 0x3dcc78, emissiveIntensity: 1.4, roughness: 0.3 }),
    0,
    0.08,
    0,
  );
  led.rotation.x = Math.PI / 2;
  const strobe = mesh(
    new THREE.SphereGeometry(0.014, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffc14a, emissiveIntensity: 2.2 }),
    0.1,
    0.07,
    -0.12,
  );
  const antenna = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 8), mats.metal, 0.08, 0.16, -0.12);
  root.add(chassis, canopy, belly, stripe, led, strobe, antenna);

  const rotors: THREE.Object3D[] = [];
  const arms: Array<[number, number]> = [
    [0.3, 0.3],
    [0.3, -0.3],
    [-0.3, 0.3],
    [-0.3, -0.3],
  ];
  for (const [x, z] of arms) {
    const arm = mesh(rbox(0.3, 0.028, 0.046, 0.008), darkCarbon, x * 0.5, 0.02, z * 0.5);
    arm.lookAt(x, 0.02, z);
    const motor = mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.055, 20), mats.metal, x, 0.05, z);
    const duct = mesh(new THREE.TorusGeometry(0.125, 0.012, 10, 28), mats.darkMetal, x, 0.07, z);
    duct.rotation.x = Math.PI / 2;
    const rotor = new THREE.Group();
    const disc = mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.004, 28),
      new THREE.MeshStandardMaterial({ color: 0x2a2e32, transparent: true, opacity: 0.38, roughness: 0.4, metalness: 0.2 }),
      0,
      0,
      0,
    );
    const bladeA = mesh(rbox(0.24, 0.006, 0.028, 0.002), mats.darkMetal, 0, 0.004, 0);
    const bladeB = mesh(rbox(0.028, 0.006, 0.24, 0.002), mats.darkMetal, 0, 0.004, 0);
    rotor.add(disc, bladeA, bladeB);
    rotor.position.set(x, 0.078, z);
    rotors.push(rotor);
    root.add(arm, motor, duct, rotor);
  }

  const gimbal = mesh(new THREE.SphereGeometry(0.038, 16, 16), mats.metal, 0, -0.05, 0.14);
  const lens = mesh(
    new THREE.SphereGeometry(0.03, 20, 20),
    new THREE.MeshPhysicalMaterial({
      color: 0x1a242c,
      roughness: 0.06,
      metalness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.4,
    }),
    0,
    -0.05,
    0.175,
  );
  root.add(gimbal, lens);
  if (assault) {
    root.add(mesh(rbox(0.08, 0.05, 0.16, 0.01), mats.polymerOrange, 0, -0.1, 0.02));
    const pod = mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.05, 16), mats.metal, 0, -0.1, 0.12);
    pod.rotation.x = Math.PI / 2;
    root.add(pod);
  }
  root.scale.setScalar(assault ? 1.2 : 1.05);
  return { root, rotors, lens };
}

export interface OperatorView {
  root: THREE.Group;
  gun: THREE.Object3D;
  tick?: (dt: number) => void;
  play?: (clip: "Idle_Gun_Pointing" | "Run" | "Run_Shoot" | "Gun_Shoot" | "Roll" | "HitRecieve" | "Death") => void;
}

export function createOperator(mats: WorldMaterials, team: "ally" | "rival"): OperatorView {
  const root = new THREE.Group();
  root.name = team === "ally" ? "ally-operator" : "rival-operator";
  const cloth = new THREE.MeshStandardMaterial({
    color: team === "ally" ? 0x2c3428 : 0x242220,
    roughness: 0.82,
    map: mats.fieldPolymer.map,
    normalMap: mats.fieldPolymer.normalMap,
  });
  const vest = new THREE.MeshStandardMaterial({
    color: team === "ally" ? 0x3a3428 : 0x1c2024,
    roughness: 0.58,
    metalness: 0.12,
    envMapIntensity: 0.7,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: team === "ally" ? 0xc46a2d : 0x8a4030,
    roughness: 0.45,
    metalness: 0.2,
  });
  const skin = new THREE.MeshStandardMaterial({ color: 0xb0896c, roughness: 0.62 });
  const helm = new THREE.MeshStandardMaterial({ color: 0x161a1e, roughness: 0.32, metalness: 0.48, envMapIntensity: 1.15 });
  const visor = new THREE.MeshPhysicalMaterial({
    color: 0x142028,
    roughness: 0.06,
    metalness: 0.25,
    transparent: true,
    opacity: 0.78,
    envMapIntensity: 1.4,
  });

  const hips = mesh(rbox(0.3, 0.16, 0.2, 0.04), cloth, 0, 0.92, 0);
  const thighL = mesh(new THREE.CapsuleGeometry(0.06, 0.28, 6, 12), cloth, -0.09, 0.68, 0);
  const thighR = mesh(new THREE.CapsuleGeometry(0.06, 0.28, 6, 12), cloth, 0.09, 0.68, 0);
  const shinL = mesh(new THREE.CapsuleGeometry(0.05, 0.26, 6, 12), cloth, -0.09, 0.34, 0.01);
  const shinR = mesh(new THREE.CapsuleGeometry(0.05, 0.26, 6, 12), cloth, 0.09, 0.34, 0.01);
  const torso = mesh(rbox(0.36, 0.42, 0.22, 0.05), cloth, 0, 1.24, 0);
  const plate = mesh(rbox(0.3, 0.32, 0.06, 0.02), vest, 0, 1.26, 0.12);
  const pouchL = mesh(rbox(0.08, 0.1, 0.05, 0.01), vest, -0.1, 1.12, 0.14);
  const pouchR = mesh(rbox(0.08, 0.1, 0.05, 0.01), vest, 0.1, 1.12, 0.14);
  const pack = mesh(rbox(0.26, 0.34, 0.14, 0.03), mats.fieldPolymer, 0, 1.28, -0.18);
  const radio = mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.32, 8), mats.metal, 0.1, 1.56, -0.22);
  const shoulderL = mesh(rbox(0.12, 0.08, 0.14, 0.03), vest, -0.24, 1.42, 0);
  const shoulderR = mesh(rbox(0.12, 0.08, 0.14, 0.03), vest, 0.24, 1.42, 0);
  const neck = mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.08, 12), cloth, 0, 1.5, 0);
  const head = mesh(new THREE.SphereGeometry(0.1, 20, 16), skin, 0, 1.62, 0.01);
  const helmet = mesh(new THREE.SphereGeometry(0.132, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.58), helm, 0, 1.66, 0);
  const brim = mesh(new THREE.CylinderGeometry(0.14, 0.145, 0.025, 20), helm, 0, 1.58, 0.02);
  const visorMesh = mesh(rbox(0.2, 0.06, 0.05, 0.012), visor, 0, 1.61, 0.11);
  const bootL = mesh(rbox(0.12, 0.11, 0.24, 0.02), mats.rubber, -0.09, 0.06, 0.04);
  const bootR = mesh(rbox(0.12, 0.11, 0.24, 0.02), mats.rubber, 0.09, 0.06, 0.04);
  const armL = mesh(new THREE.CapsuleGeometry(0.04, 0.28, 6, 12), cloth, -0.22, 1.22, 0.1);
  armL.rotation.x = -0.7;
  armL.rotation.z = 0.35;
  const armR = mesh(new THREE.CapsuleGeometry(0.04, 0.26, 6, 12), cloth, 0.2, 1.18, 0.16);
  armR.rotation.x = -1.05;
  const band = mesh(rbox(0.38, 0.045, 0.24, 0.01), accent, 0, 1.4, 0.01);

  const gun = new THREE.Group();
  gun.add(mesh(rbox(0.042, 0.068, 0.36, 0.008), mats.fieldPolymer, 0, 0, 0.08));
  const gBarrel = mesh(new THREE.CylinderGeometry(0.011, 0.012, 0.22, 16), mats.metal, 0, 0.016, 0.34);
  gBarrel.rotation.x = Math.PI / 2;
  gun.add(gBarrel);
  gun.add(mesh(rbox(0.028, 0.018, 0.08, 0.004), mats.darkMetal, 0, 0.048, 0.02));
  gun.add(mesh(rbox(0.03, 0.09, 0.05, 0.006), mats.darkMetal, 0, -0.07, 0.02));
  gun.position.set(0.12, 1.18, 0.34);
  gun.rotation.x = -0.08;

  root.add(
    hips,
    thighL,
    thighR,
    shinL,
    shinR,
    torso,
    plate,
    pouchL,
    pouchR,
    pack,
    radio,
    shoulderL,
    shoulderR,
    neck,
    head,
    helmet,
    brim,
    visorMesh,
    bootL,
    bootR,
    armL,
    armR,
    band,
    gun,
  );
  return { root, gun };
}

export interface NodeView {
  root: THREE.Group;
  ring: THREE.Mesh;
  lamp: THREE.Mesh;
}

export function createRelayNode(mats: WorldMaterials): NodeView {
  const root = new THREE.Group();
  root.name = "relay-node";
  const plinth = mesh(rbox(1.18, 0.16, 0.84, 0.02), mats.concrete, 0, 0.08, 0);
  const cabinet = mesh(rbox(0.92, 1.42, 0.58, 0.035), mats.darkMetal, 0, 0.87, 0);
  const door = mesh(rbox(0.78, 1.22, 0.04, 0.012), mats.metal, 0, 0.88, 0.3);
  const screen = mesh(
    rbox(0.42, 0.22, 0.02, 0.006),
    new THREE.MeshStandardMaterial({ color: 0x1a2420, emissive: 0x3d8f68, emissiveIntensity: 0.55, roughness: 0.3 }),
    0,
    1.18,
    0.33,
  );
  const vent = mesh(rbox(0.5, 0.14, 0.02, 0.006), mats.hazard, 0, 0.52, 0.33);
  const handle = mesh(rbox(0.04, 0.14, 0.03, 0.006), mats.polymerOrange, 0.28, 0.86, 0.34);
  const railL = mesh(rbox(0.04, 1.3, 0.04, 0.008), mats.metal, -0.48, 0.86, 0);
  const railR = mesh(rbox(0.04, 1.3, 0.04, 0.008), mats.metal, 0.48, 0.86, 0);
  const mast = mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.85, 12), mats.darkMetal, 0, 2.02, 0);
  const dish = mesh(new THREE.SphereGeometry(0.2, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), mats.metal, 0, 2.48, 0);
  const yagi = mesh(rbox(0.42, 0.012, 0.012, 0.003), mats.metal, 0.18, 2.22, 0);
  const lamp = mesh(
    new THREE.SphereGeometry(0.045, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xd9a441, emissive: 0xd9a441, emissiveIntensity: 1.1 }),
    0.28,
    1.38,
    0.33,
  );
  const ring = mesh(
    new THREE.RingGeometry(1.5, 1.85, 48),
    new THREE.MeshBasicMaterial({ color: 0xd9a441, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    0,
    0.03,
    0,
  );
  ring.rotation.x = -Math.PI / 2;
  const stripCyan = mesh(
    rbox(0.7, 0.035, 0.02, 0.006),
    new THREE.MeshStandardMaterial({ color: 0x1ad4f0, emissive: 0x1ad4f0, emissiveIntensity: 1.6, roughness: 0.28 }),
    0,
    0.42,
    0.34,
  );
  const stripAmber = mesh(
    rbox(0.7, 0.035, 0.02, 0.006),
    new THREE.MeshStandardMaterial({ color: 0xe08a32, emissive: 0xe08a32, emissiveIntensity: 1.35, roughness: 0.28 }),
    0,
    0.34,
    0.34,
  );
  const shadow = mesh(
    new THREE.CircleGeometry(0.72, 28),
    new THREE.MeshBasicMaterial({ color: 0x05070a, transparent: true, opacity: 0.4, depthWrite: false }),
    0,
    0.012,
    0,
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.15, 0.7, 1);
  shadow.raycast = () => undefined;
  root.add(plinth, cabinet, door, screen, vent, handle, railL, railR, mast, dish, yagi, lamp, ring, stripCyan, stripAmber, shadow);
  return { root, ring, lamp };
}

export function createSupplyCrate(mats: WorldMaterials): THREE.Group {
  const root = new THREE.Group();
  root.name = "supply-crate";
  const box = mesh(rbox(0.7, 0.42, 0.48, 0.02), mats.polymerGrey, 0, 0.22, 0);
  const lid = mesh(rbox(0.72, 0.06, 0.5, 0.012), mats.darkMetal, 0, 0.46, 0);
  const band = mesh(rbox(0.74, 0.08, 0.12, 0.01), mats.polymerOrange, 0, 0.28, 0);
  const latch = mesh(rbox(0.08, 0.08, 0.04, 0.008), mats.metal, 0, 0.4, 0.26);
  root.add(box, lid, band, latch);
  return root;
}

export interface WardenView {
  root: THREE.Group;
  rotors: THREE.Object3D[];
  weakPoints: THREE.Object3D[];
}

export function createWarden(mats: WorldMaterials): WardenView {
  const root = new THREE.Group();
  root.name = "relay-warden";
  const hull = mesh(new THREE.CylinderGeometry(2.35, 2.7, 0.62, 32), mats.darkMetal, 0, 0, 0);
  const deck = mesh(new THREE.CylinderGeometry(2.05, 2.05, 0.16, 32), mats.metal, 0, 0.4, 0);
  const cabin = mesh(rbox(1.5, 0.62, 1.4, 0.08), mats.polymerGrey, 0, 0.82, 0);
  const canopy = mesh(
    new THREE.SphereGeometry(0.42, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55),
    mats.glass,
    0,
    0.95,
    0.28,
  );
  const stripe = mesh(rbox(5.1, 0.1, 0.32, 0.02), mats.hazard, 0, 0.1, 0);
  const mast = mesh(new THREE.CylinderGeometry(0.07, 0.09, 1.5, 12), mats.metal, 0, 1.75, 0);
  const dish = mesh(new THREE.SphereGeometry(0.48, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mats.metal, 0, 2.48, 0);
  const radar = mesh(new THREE.TorusGeometry(0.5, 0.03, 10, 28), mats.metal, 0, 2.48, 0);
  radar.rotation.x = Math.PI / 2;
  const turbineL = mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.7, 20), mats.darkMetal, -1.15, 0.12, -0.2);
  turbineL.rotation.x = Math.PI / 2;
  const turbineR = mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.7, 20), mats.darkMetal, 1.15, 0.12, -0.2);
  turbineR.rotation.x = Math.PI / 2;
  const spot = new THREE.SpotLight(0xffe2b0, 8, 28, 0.45, 0.4, 1.2);
  spot.position.set(0, -0.2, 0.2);
  spot.target.position.set(0, -8, 0);
  const spotHousing = mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.12, 16), mats.metal, 0, -0.32, 0.15);
  root.add(hull, deck, cabin, canopy, stripe, mast, dish, radar, turbineL, turbineR, spot, spot.target, spotHousing);

  const rotors: THREE.Object3D[] = [];
  const weakPoints: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 3.3;
    const z = Math.sin(a) * 3.3;
    const arm = mesh(rbox(1.7, 0.12, 0.22, 0.03), mats.darkMetal, x * 0.55, 0.05, z * 0.55);
    arm.lookAt(x, 0.05, z);
    const motor = mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.26, 18), mats.metal, x, 0.12, z);
    const duct = mesh(new THREE.TorusGeometry(0.55, 0.035, 10, 28), mats.polymerGrey, x, 0.22, z);
    duct.rotation.x = Math.PI / 2;
    const rotor = new THREE.Group();
    const blade = mesh(rbox(1.6, 0.035, 0.14, 0.01), mats.polymerGrey, 0, 0, 0);
    const blade2 = mesh(rbox(0.14, 0.035, 1.6, 0.01), mats.polymerGrey, 0, 0, 0);
    rotor.add(blade, blade2);
    rotor.position.set(x, 0.28, z);
    const weak = mesh(
      new THREE.SphereGeometry(0.18, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xc46a2d, emissive: 0xc46a2d, emissiveIntensity: 1.1 }),
      x,
      0.14,
      z,
    );
    rotors.push(rotor);
    weakPoints.push(weak);
    root.add(arm, motor, duct, rotor, weak);
  }
  return { root, rotors, weakPoints };
}

export function createCar(mats: WorldMaterials, paintIndex: number): THREE.Group {
  const root = new THREE.Group();
  const paint = mats.carPaint[paintIndex % mats.carPaint.length];
  const body = mesh(rbox(1.8, 0.55, 4.2, 0.08), paint, 0, 0.5, 0);
  const cabin = mesh(rbox(1.65, 0.5, 2.1, 0.08), paint, 0, 0.98, -0.15);
  const glass = mesh(rbox(1.55, 0.38, 1.9, 0.06), mats.glass, 0, 1.0, -0.15);
  const bumperF = mesh(rbox(1.82, 0.22, 0.18, 0.04), mats.darkMetal, 0, 0.38, 2.1);
  const bumperR = mesh(rbox(1.82, 0.22, 0.18, 0.04), mats.darkMetal, 0, 0.38, -2.1);
  root.add(body, cabin, glass, bumperF, bumperR);
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 18);
  const positions: Array<[number, number]> = [
    [-0.85, 1.35],
    [0.85, 1.35],
    [-0.85, -1.35],
    [0.85, -1.35],
  ];
  for (const [x, z] of positions) {
    const wheel = mesh(wheelGeo, mats.rubber, x, 0.32, z);
    wheel.rotation.z = Math.PI / 2;
    root.add(wheel);
  }
  return root;
}

export function createTree(mats: WorldMaterials, scale = 1): THREE.Group {
  const root = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.12 * scale, 0.18 * scale, 2.2 * scale, 12), mats.bark, 0, 1.1 * scale, 0);
  const crownA = mesh(new THREE.IcosahedronGeometry(1.15 * scale, 1), mats.foliage, 0, 2.55 * scale, 0);
  const crownB = mesh(new THREE.IcosahedronGeometry(0.9 * scale, 1), mats.foliage, 0.55 * scale, 2.95 * scale, 0.15 * scale);
  const crownC = mesh(new THREE.IcosahedronGeometry(0.8 * scale, 1), mats.foliage, -0.5 * scale, 2.8 * scale, -0.2 * scale);
  root.add(trunk, crownA, crownB, crownC);
  return root;
}

export function createStreetLamp(mats: WorldMaterials): THREE.Group {
  const root = new THREE.Group();
  const pole = mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.2, 12), mats.darkMetal, 0, 2.6, 0);
  const arm = mesh(rbox(0.08, 0.08, 1.1, 0.02), mats.darkMetal, 0, 5.15, 0.45);
  const head = mesh(rbox(0.28, 0.12, 0.5, 0.03), mats.metal, 0, 5.05, 0.95);
  const glow = mesh(rbox(0.22, 0.04, 0.4, 0.01), mats.lampGlow, 0, 4.97, 0.95);
  root.add(pole, arm, head, glow);
  return root;
}

export function createBench(mats: WorldMaterials): THREE.Group {
  const root = new THREE.Group();
  const seat = mesh(rbox(1.6, 0.08, 0.42, 0.02), mats.wood, 0, 0.42, 0);
  const back = mesh(rbox(1.6, 0.4, 0.08, 0.02), mats.wood, 0, 0.68, -0.18);
  const legL = mesh(rbox(0.08, 0.42, 0.38, 0.015), mats.darkMetal, -0.65, 0.21, 0);
  const legR = mesh(rbox(0.08, 0.42, 0.38, 0.015), mats.darkMetal, 0.65, 0.21, 0);
  root.add(seat, back, legL, legR);
  return root;
}

export function createJerseyBarrier(mats: WorldMaterials): THREE.Group {
  const root = new THREE.Group();
  const base = mesh(rbox(2.2, 0.55, 0.55, 0.04), mats.concrete, 0, 0.28, 0);
  const top = mesh(rbox(2.2, 0.4, 0.32, 0.04), mats.concrete, 0, 0.72, 0);
  const stripe = mesh(rbox(2.22, 0.1, 0.34, 0.02), mats.hazard, 0, 0.78, 0);
  root.add(base, top, stripe);
  return root;
}

export function createPlanter(mats: WorldMaterials): THREE.Group {
  const root = new THREE.Group();
  const box = mesh(rbox(1.3, 0.7, 1.3, 0.04), mats.concrete, 0, 0.35, 0);
  const soil = mesh(rbox(1.1, 0.08, 1.1, 0.02), mats.dirt, 0, 0.72, 0);
  const bush = mesh(new THREE.IcosahedronGeometry(0.55, 1), mats.foliage, 0, 1.15, 0);
  root.add(box, soil, bush);
  return root;
}

export function createBusShelter(mats: WorldMaterials): THREE.Group {
  const root = new THREE.Group();
  const postA = mesh(rbox(0.08, 2.4, 0.08, 0.015), mats.darkMetal, -1.3, 1.2, -0.5);
  const postB = mesh(rbox(0.08, 2.4, 0.08, 0.015), mats.darkMetal, 1.3, 1.2, -0.5);
  const postC = mesh(rbox(0.08, 2.4, 0.08, 0.015), mats.darkMetal, -1.3, 1.2, 0.5);
  const postD = mesh(rbox(0.08, 2.4, 0.08, 0.015), mats.darkMetal, 1.3, 1.2, 0.5);
  const roof = mesh(rbox(2.9, 0.08, 1.3, 0.02), mats.metal, 0, 2.42, 0);
  const back = mesh(rbox(2.6, 1.8, 0.04, 0.01), mats.glass, 0, 1.3, -0.52);
  const bench = createBench(mats);
  bench.position.set(0, 0, -0.15);
  root.add(postA, postB, postC, postD, roof, back, bench);
  return root;
}

export function createUtilityBox(mats: WorldMaterials): THREE.Group {
  const root = new THREE.Group();
  const box = mesh(rbox(0.7, 1.15, 0.4, 0.03), mats.darkMetal, 0, 0.58, 0);
  const panel = mesh(rbox(0.5, 0.3, 0.02, 0.006), mats.hazard, 0, 0.85, 0.21);
  root.add(box, panel);
  return root;
}

export function createBollard(mats: WorldMaterials): THREE.Mesh {
  return mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.85, 14), mats.darkMetal, 0, 0.42, 0);
}

export function createAcUnit(mats: WorldMaterials): THREE.Group {
  const root = new THREE.Group();
  const box = mesh(rbox(1.1, 0.55, 0.8, 0.03), mats.metal, 0, 0.28, 0);
  const fan = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 16), mats.darkMetal, 0, 0.58, 0);
  root.add(box, fan);
  return root;
}

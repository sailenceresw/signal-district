import * as THREE from "three";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";

export type OperatorClip =
  | "Idle_Gun_Pointing"
  | "Run"
  | "Run_Shoot"
  | "Gun_Shoot"
  | "Roll"
  | "HitRecieve"
  | "Death";

export interface RiggedOperator {
  root: THREE.Group;
  gun: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  clips: string[];
  play: (clip: OperatorClip, fade?: number) => void;
  tick: (dt: number) => void;
  current: () => string;
}

const CLIP_ORDER: OperatorClip[] = [
  "Idle_Gun_Pointing",
  "Run",
  "Run_Shoot",
  "Gun_Shoot",
  "Roll",
  "HitRecieve",
  "Death",
];

function findClip(animations: THREE.AnimationClip[], name: OperatorClip): THREE.AnimationClip | undefined {
  return animations.find((clip) => clip.name === name || clip.name.endsWith(`|${name}`) || clip.name.endsWith(name));
}

function contactShadow(): THREE.Mesh {
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 28),
    new THREE.MeshBasicMaterial({
      color: 0x05070a,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  shadow.name = "contact-shadow";
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(1.35, 0.9, 1);
  shadow.position.y = 0.015;
  shadow.raycast = () => undefined;
  return shadow;
}

function ground(root: THREE.Object3D): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (!Number.isFinite(box.min.y)) return;
  root.position.y -= box.min.y;
}

function isHeadMesh(name: string): boolean {
  return /head|visor|helmet/i.test(name);
}

function dressMaterial(mat: THREE.Material, meshName: string): THREE.Material {
  const cloned = mat.clone();
  const std = cloned as THREE.MeshStandardMaterial;
  if (!std.isMeshStandardMaterial) return cloned;
  std.envMapIntensity = 0.12;
  std.vertexColors = false;
  std.flatShading = false;
  const key = std.name.toLowerCase();
  const head = isHeadMesh(meshName);
  if (key.includes("visor") && head) {
    std.emissive.copy(std.color);
    std.emissiveIntensity = Math.max(std.emissiveIntensity, 1.55);
  } else if (key.includes("visor")) {
    std.emissive.setHex(0x000000);
    std.emissiveIntensity = 0;
    std.color.setHex(0x8b95a1);
    std.roughness = 0.78;
    std.metalness = 0.18;
  } else if (/cordura|plate|boot|strap|charcoal|navy|gunmetal|obsidian|titanium/i.test(key)) {
    std.color.multiplyScalar(0.58);
    std.roughness = Math.max(std.roughness, 0.74);
    std.metalness = Math.min(std.metalness || 0.2, 0.32);
    std.emissive.setHex(0x000000);
    std.emissiveIntensity = 0;
  }
  std.needsUpdate = true;
  return std;
}

function findHand(root: THREE.Object3D): THREE.Object3D | null {
  const names = ["WristR", "Hand.R", "HandR", "wrist.R", "RightHand"];
  for (const name of names) {
    const found = root.getObjectByName(name);
    if (found) return found;
  }
  let match: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (!match && /wrist\.?r|hand\.?r|righthand/i.test(obj.name)) match = obj;
  });
  return match;
}

function followHand(operatorRoot: THREE.Object3D, hand: THREE.Object3D, rifle: THREE.Object3D): void {
  operatorRoot.updateMatrixWorld(true);
  const pos = new THREE.Vector3();
  const handQuat = new THREE.Quaternion();
  const rootQuat = new THREE.Quaternion();
  hand.getWorldPosition(pos);
  hand.getWorldQuaternion(handQuat);
  operatorRoot.getWorldQuaternion(rootQuat);
  operatorRoot.worldToLocal(pos);
  rifle.position.copy(pos);
  rifle.quaternion.identity();
  if (rifle.userData.forward === "z+") {
    rifle.position.z += 0.16;
    rifle.position.y -= 0.04;
    rifle.rotation.set(-0.08, 0, 0);
    rifle.scale.setScalar(1);
  } else {
    rifle.quaternion.copy(rootQuat.invert().multiply(handQuat));
    rifle.rotateX(-Math.PI / 2);
    rifle.rotateZ(Math.PI / 2);
    rifle.scale.setScalar(0.9);
  }
}

export function attachRifle(operatorRoot: THREE.Object3D, rifle: THREE.Object3D): THREE.Object3D | null {
  const hand = findHand(operatorRoot);
  rifle.name = "operator-rifle";
  rifle.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.frustumCulled = false;
    }
  });
  operatorRoot.add(rifle);
  if (!hand) {
    rifle.position.set(0.28, 1.15, 0.18);
    rifle.rotation.set(-0.2, rifle.userData.forward === "z+" ? 0 : Math.PI, 0);
    rifle.scale.setScalar(rifle.userData.forward === "z+" ? 1 : 0.9);
    return null;
  }
  followHand(operatorRoot, hand, rifle);
  return hand;
}

export function createRiggedOperator(gltf: GLTF, scale = 1, rifle?: THREE.Object3D): RiggedOperator {
  const model = cloneSkinned(gltf.scene) as THREE.Group;
  model.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    if (mesh.geometry) {
      mesh.geometry = mesh.geometry.clone();
      mesh.geometry.computeVertexNormals();
    }
    const source = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = source.map((mat) => dressMaterial(mat, mesh.name));
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  });

  const root = new THREE.Group();
  root.name = "rigged-operator";
  root.add(model);
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const height = Math.max(0.2, box.max.y - box.min.y);
  model.scale.multiplyScalar((1.78 * scale) / height);
  ground(model);
  root.add(contactShadow());

  const mixer = new THREE.AnimationMixer(model);
  const actions = new Map<OperatorClip, THREE.AnimationAction>();
  for (const name of CLIP_ORDER) {
    const clip = findClip(gltf.animations, name);
    if (!clip) continue;
    const action = mixer.clipAction(clip);
    action.enabled = true;
    actions.set(name, action);
  }

  let current: OperatorClip = "Idle_Gun_Pointing";
  const play = (clip: OperatorClip, fade = 0.18): void => {
    const next = actions.get(clip) ?? actions.get("Idle_Gun_Pointing");
    if (!next) return;
    if (clip === current && next.isRunning()) return;
    const prev = actions.get(current);
    next.reset();
    next.setLoop(clip === "Death" || clip === "HitRecieve" || clip === "Gun_Shoot" || clip === "Roll" ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = clip === "Death";
    next.fadeIn(fade);
    next.play();
    if (prev && prev !== next) prev.fadeOut(fade);
    current = clip;
  };
  play("Idle_Gun_Pointing", 0);

  const gun = rifle ?? new THREE.Object3D();
  gun.name = "operator-gun";
  const hand = rifle ? attachRifle(root, rifle) : null;
  if (!rifle) root.add(gun);

  return {
    root,
    gun,
    mixer,
    clips: gltf.animations.map((clip) => clip.name),
    play,
    tick: (dt: number) => {
      mixer.update(dt);
      const held = root.getObjectByName("operator-rifle") ?? rifle;
      if (held && hand) followHand(root, hand, held);
    },
    current: () => current,
  };
}

export function clipNames(gltf: GLTF): string[] {
  return gltf.animations.map((clip) => clip.name);
}

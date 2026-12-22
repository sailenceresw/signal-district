import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import type { LoadoutState, SkinId, WeaponId } from "../game/types";
import { applyStudioFinish, attachWeaponParts } from "./attachments";
import {
  createDrone,
  createOperator,
  createRelayNode,
  createSupplyCrate,
  createTagger,
  type DroneView,
  type NodeView,
  type OperatorView,
  type TaggerView,
} from "./heroes";
import type { WorldMaterials } from "./materials";
import { attachRifle, createRiggedOperator } from "./operators";
import { PROP_GLB, PROP_SCALE, WEAPON_GLB, type PropKind } from "./v32";

interface ModelManifest {
  characters?: Record<string, string | null>;
  weapons?: Record<string, string | null>;
  props?: Record<string, string | null>;
}

export const MODEL_FILES = {
  viperMk1: "/models/viper_mk1.glb",
  operatorRival: "/models/operator_rival.glb",
  operatorAlly: "/models/operator_ally.glb",
  operatorCommander: "/models/operator_commander.glb",
  operatorFemaleAlly: "/models/operator_female_ally.glb",
  reconQuadcopter: "/models/recon_quadcopter.glb",
  streetRelayNode: "/models/street_relay_node.glb",
} as const;

export type ModelKey = keyof typeof MODEL_FILES;
export type OperatorRole = "ally" | "rival" | "commander" | "female";

function cloneMaterials(root: THREE.Object3D, envMapIntensity: number): void {
  root.traverse((obj) => {
    const meshObj = obj as THREE.Mesh;
    if (!meshObj.isMesh) return;
    meshObj.castShadow = true;
    meshObj.receiveShadow = true;
    meshObj.frustumCulled = false;
    const mats = Array.isArray(meshObj.material) ? meshObj.material : [meshObj.material];
    const cloned = mats.map((mat) => {
      const next = mat.clone();
      const std = next as THREE.MeshStandardMaterial;
      if (std.isMeshStandardMaterial) {
        std.envMapIntensity = envMapIntensity;
        std.needsUpdate = true;
      }
      return next;
    });
    meshObj.material = Array.isArray(meshObj.material) ? cloned : cloned[0];
  });
}

function contactShadow(radius: number): THREE.Mesh {
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 28),
    new THREE.MeshBasicMaterial({
      color: 0x05070a,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  shadow.name = "contact-shadow";
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.raycast = () => undefined;
  return shadow;
}

function seatModel(model: THREE.Object3D): THREE.Box3 {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  if (Number.isFinite(box.min.y)) model.position.y -= box.min.y;
  model.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(model);
}

export class AssetRegistry {
  private readonly loader = new GLTFLoader();
  private readonly cache = new Map<ModelKey, GLTF | null>();
  private readonly weapons = new Map<string, GLTF | null>();
  private readonly props = new Map<string, GLTF | null>();
  private readonly weaponLoads = new Map<string, Promise<void>>();
  private readonly propLoads = new Map<string, Promise<void>>();
  readonly mats: WorldMaterials;
  loadedOperators = 0;
  playingClip = "";
  onAssetsReady: (() => void) | null = null;

  constructor(mats: WorldMaterials) {
    this.mats = mats;
  }

  async preload(): Promise<void> {
    await this.applyManifest();
    const keys = Object.keys(MODEL_FILES) as ModelKey[];
    await Promise.all(keys.map((key) => (this.cache.has(key) ? Promise.resolve() : this.tryLoad(key))));
    this.loadedOperators = (["operatorRival", "operatorAlly", "operatorCommander", "operatorFemaleAlly"] as ModelKey[]).filter(
      (key) => Boolean(this.cache.get(key)?.animations.length),
    ).length;
  }

  weaponReady(weaponId: string): boolean {
    return this.weapons.has(weaponId);
  }

  propsReady(): boolean {
    return (Object.keys(PROP_GLB) as PropKind[]).every((kind) => this.props.has(kind));
  }

  async ensureWeapon(weaponId: string): Promise<void> {
    const id = (weaponId in WEAPON_GLB ? weaponId : "viper") as WeaponId;
    if (this.weapons.has(id)) return;
    const pending = this.weaponLoads.get(id);
    if (pending) {
      await pending;
      return;
    }
    const load = this.loadUrl(WEAPON_GLB[id]).then((gltf) => {
      this.weapons.set(id, gltf);
      this.weaponLoads.delete(id);
      this.onAssetsReady?.();
    });
    this.weaponLoads.set(id, load);
    await load;
  }

  async ensureProps(): Promise<void> {
    await Promise.all((Object.keys(PROP_GLB) as PropKind[]).map((kind) => this.ensureProp(kind)));
  }

  async ensureCombatAssets(weaponId: string): Promise<void> {
    await Promise.all([this.preload(), this.ensureProps(), this.ensureWeapon(weaponId), this.ensureWeapon("viper")]);
  }

  private async ensureProp(kind: PropKind): Promise<void> {
    if (this.props.has(kind)) return;
    const pending = this.propLoads.get(kind);
    if (pending) {
      await pending;
      return;
    }
    const load = this.loadUrl(PROP_GLB[kind]).then((gltf) => {
      this.props.set(kind, gltf);
      this.propLoads.delete(kind);
    });
    this.propLoads.set(kind, load);
    await load;
  }

  private async applyManifest(): Promise<void> {
    try {
      const response = await fetch("/models/manifest.json");
      if (!response.ok) return;
      const manifest = (await response.json()) as ModelManifest;
      const next = MODEL_FILES as Record<ModelKey, string>;
      if (manifest.characters?.ally) next.operatorAlly = manifest.characters.ally;
      if (manifest.characters?.rival) next.operatorRival = manifest.characters.rival;
      if (manifest.characters?.commander) next.operatorCommander = manifest.characters.commander;
      if (manifest.characters?.female) next.operatorFemaleAlly = manifest.characters.female;
      if (manifest.weapons?.viper) next.viperMk1 = manifest.weapons.viper;
      if (manifest.props?.relayNode) next.streetRelayNode = manifest.props.relayNode;
    } catch {
      // Manifest is optional; built-in model paths remain the fallback.
    }
  }

  private async tryLoad(key: ModelKey): Promise<void> {
    const gltf = await this.loadUrl(MODEL_FILES[key]);
    this.cache.set(key, gltf);
  }

  private async loadUrl(url: string): Promise<GLTF | null> {
    try {
      const gltf = await this.loader.loadAsync(url);
      gltf.scene.traverse((obj) => {
        const meshObj = obj as THREE.Mesh;
        if (meshObj.isMesh) {
          meshObj.castShadow = true;
          meshObj.receiveShadow = true;
        }
      });
      return gltf;
    } catch {
      return null;
    }
  }

  tagger(skin: SkinId, weaponId: string, loadout?: LoadoutState, studio = false): TaggerView {
    const gltf = this.weapons.get(weaponId) ?? null;
    if (!gltf) {
      const fallback = createTagger(this.mats, skin, weaponId, loadout);
      fallback.root.userData.forward = "z-";
      fallback.root.userData.real = false;
      return fallback;
    }
    return this.realWeapon(gltf, weaponId, loadout, studio);
  }

  private realWeapon(gltf: GLTF, weaponId: string, loadout?: LoadoutState, studio = false): TaggerView {
    const root = new THREE.Group();
    root.name = `weapon-${weaponId}`;
    root.userData.forward = "z+";
    root.userData.real = true;
    const model = gltf.scene.clone(true);
    cloneMaterials(model, 1.25);
    root.add(model);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const length = Math.max(0.08, size.z);
    const muzzle = new THREE.Object3D();
    muzzle.position.set(0, 0.02, box.max.z);
    const optic = new THREE.Object3D();
    optic.position.set(0, Math.max(0.08, size.y * 0.35), 0);
    const heatBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.008, 0.01),
      new THREE.MeshBasicMaterial({ color: 0xff8a3a }),
    );
    heatBar.position.set(0.03, 0.04, 0.02);
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.03, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0 }),
    );
    flash.position.copy(muzzle.position);
    root.add(muzzle, optic, heatBar, flash);
    if (studio) {
      applyStudioFinish(model, loadout);
      attachWeaponParts(root, model, box, loadout);
    }
    root.userData.length = length;
    return { root, muzzle, optic, heatBar, flash };
  }

  drone(assault: boolean): DroneView {
    return createDrone(this.mats, assault);
  }

  operator(team: "ally" | "rival", role: OperatorRole = team, weaponId = "viper"): OperatorView {
    const key: ModelKey =
      role === "commander"
        ? "operatorCommander"
        : role === "female"
          ? "operatorFemaleAlly"
          : team === "ally"
            ? "operatorAlly"
            : "operatorRival";
    const gltf = this.cache.get(key);
    if (!gltf) return createOperator(this.mats, team);
    const rifle = this.tagger("field-grey", weaponId).root;
    const rig = createRiggedOperator(gltf, role === "commander" ? 1.12 : 1, rifle);
    this.playingClip = rig.current();
    return {
      root: rig.root,
      gun: rig.gun,
      tick: (dt) => {
        rig.tick(dt);
        this.playingClip = rig.current();
      },
      play: (clip) => rig.play(clip),
    };
  }

  refreshOperatorWeapon(root: THREE.Object3D, weaponId = "viper"): void {
    const old = root.getObjectByName("operator-rifle");
    if (old) root.remove(old);
    const rifle = this.tagger("field-grey", weaponId).root;
    attachRifle(root, rifle);
  }

  node(): NodeView {
    return createRelayNode(this.mats);
  }

  crate(kind: PropKind | "ammo" | "armor" | "medkit" | "drop" | "supply" = "supply"): THREE.Group {
    const propKind = kind as PropKind;
    const gltf = this.props.get(propKind) ?? null;
    if (!gltf) {
      const fallback = createSupplyCrate(this.mats);
      fallback.userData.real = false;
      return fallback;
    }
    const root = new THREE.Group();
    root.name = `prop-${propKind}`;
    root.userData.real = true;
    const model = gltf.scene.clone(true);
    cloneMaterials(model, 0.85);
    model.scale.setScalar(PROP_SCALE[propKind]);
    root.add(model);
    const box = seatModel(model);
    const size = box.getSize(new THREE.Vector3());
    root.add(contactShadow(Math.max(0.22, Math.max(size.x, size.z) * 0.62)));
    return root;
  }

  commander(): OperatorView {
    return this.operator("rival", "commander");
  }
}

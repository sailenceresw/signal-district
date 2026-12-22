import * as THREE from "three";
import { FieldAudio } from "../audio/sfx";
import {
  gyroToYawPitch,
  listenGyro,
  requestGyroPermission,
  startCamera,
  startEnvironmentCamera,
  stopCamera,
  type CameraSession,
  type GyroState,
} from "../ar/sensors";
import {
  calloutFor,
  clockFace,
  createMind,
  flankCover,
  nextMind,
  pickCover,
  type FighterMind,
} from "./ai";
import { addPassXp, loadLoadout, loadPassProgress, markEncounterAllied, passLevelFromXp } from "./persist";
import {
  chapterCopy,
  resolvedWeapon,
  WEAPONS,
  type BattleMode,
  type WeaponId,
  type WeaponSlot,
  type EncounterSpec,
  type HudSnapshot,
  type LoadoutState,
  type MinimapBlip,
  type RelayNodeState,
  type Screen,
  type Team,
} from "./types";
import { AssetRegistry } from "../world/assets";
import {
  buildDistrict,
  pointInCover,
  resolveCollision,
  segmentHitsCover,
  type DistrictBuild,
} from "../world/district";
import { createGpsSession, offsetMeters, startGps, stopGps, type GpsSession } from "../world/gps";
import type { DroneView, OperatorView, TaggerView } from "../world/heroes";
import { createLighting, followShadow, followSky, setStudioLighting, type LightingRig } from "../world/lighting";
import { createWorldMaterials } from "../world/materials";
import { createGunsmithStage, createShowcase, type ShowcaseRig } from "../world/showcase";
import { haptic, releaseWakeLock, requestWakeLock } from "../pwa/device";
import { beatLine } from "../data/story";
import { advanceChapter, loadStory, noteCrate, noteTag, unlockNextIntel } from "./storyProgress";

interface Fighter {
  id: string;
  name: string;
  team: "ally" | "rival";
  x: number;
  z: number;
  yaw: number;
  hp: number;
  shield: number;
  tagged: boolean;
  respawn: number;
  fireCd: number;
  mind: FighterMind;
  view: OperatorView;
  hit: THREE.Mesh;
  human: boolean;
  playerId: string | null;
  remoteX: number;
  remoteZ: number;
  remoteYaw: number;
}

export interface RemoteActor {
  id: string;
  name: string;
  team: "ally" | "rival";
  x: number;
  z: number;
  yaw: number;
  hp: number;
  tagged: boolean;
}

export interface MatchHit {
  id: string;
  from: string;
  to: string;
  damage: number;
}

interface DroneUnit {
  id: string;
  assault: boolean;
  x: number;
  y: number;
  z: number;
  hp: number;
  fireCd: number;
  view: DroneView;
  hit: THREE.Mesh;
  alive: boolean;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
}

interface SmokeCloud {
  group: THREE.Group;
  puffs: SmokePuff[];
  life: number;
  x: number;
  z: number;
}

type PickupKind = "ammo" | "armor" | "medkit" | "drop" | "supply";

interface CrateUnit {
  x: number;
  z: number;
  taken: boolean;
  kind: PickupKind;
  mesh: THREE.Group;
}

interface NodeUnit {
  state: RelayNodeState;
  view: ReturnType<AssetRegistry["node"]>;
}

export interface EngineHandles {
  canvas: HTMLCanvasElement;
  video: HTMLVideoElement;
}

declare global {
  interface Window {
    __signal?: {
      ready: boolean;
      getHud: () => HudSnapshot;
      startMode: (mode: BattleMode) => void;
      startEncounter: (encounter: EncounterSpec) => void;
      fire: () => void;
      reload: () => void;
      setScreen: (screen: Screen) => void;
      captureTick: () => void;
      operators: () => { loaded: number; clip: string; visible?: boolean; scale?: number; minY?: number | null; maxY?: number | null; childCount?: number };
      weaponReady: (id: string) => boolean;
      propsReady: () => boolean;
      fighters: () => Array<{ name: string; y: number; footY: number; z: number; x?: number }>;
      gunsmithFrame: () => { minX: number; maxX: number; minY: number; maxY: number; fits: boolean } | null;
      stats: () => { softwareGl: boolean; calls: number; triangles: number; shadows: boolean };
      matchInfo: () => { humans: number; remotes: number; cameraLive: boolean; cameraBlocked: boolean; squadLabel: string };
      debugTagNearestRival: () => HudSnapshot;
    };
  }
}

const PLAYER_HEIGHT = 1.62;
const PRACTICE_EYE = 1.65;
const PRACTICE_FOV = 34;
const PRACTICE_HORIZON = 0.565;
const ALLY_NAMES = ["Rook", "Mesa"];
const RIVAL_NAMES = ["Voss", "Keene", "Hale"];
const PRACTICE_CRATE_SPOTS: Array<{ x: number; z: number }> = [
  { x: -0.95, z: -9.15 },
  { x: 0.85, z: -9.35 },
  { x: -0.15, z: -10.6 },
  { x: 1.2, z: -11.1 },
  { x: -1.5, z: -9.7 },
  { x: 1.5, z: -10.2 },
  { x: -1.25, z: -11.6 },
  { x: 0.2, z: -12.4 },
];

function rendererLabel(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
  return debugInfo
    ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL))
    : String(gl.getParameter(gl.RENDERER));
}

function isSoftwareGl(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  return /swiftshader|llvmpipe|softpipe|software/i.test(rendererLabel(gl));
}

export class SignalEngine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly audio = new FieldAudio();
  readonly mats = createWorldMaterials();
  readonly assets: AssetRegistry;
  readonly district: DistrictBuild;
  readonly lighting: LightingRig;
  readonly raycaster = new THREE.Raycaster();

  screen: Screen = "title";
  mode: BattleMode | null = null;
  playing = false;
  loadout: LoadoutState = loadLoadout();
  chapter = 1;
  health = 100;
  shield = 60;
  heat = 0;
  mag = 30;
  reserve = 150;
  reloading = 0;
  reloadDuration = 1.35;
  kills = 0;
  deaths = 0;
  respawnIn = 0;
  pulseCount = 1;
  ammoBank: Partial<Record<string, { mag: number; reserve: number }>> = {};
  practicePreview = false;
  dropTimer = 18;
  storyChapter = 1;
  lowAmmoCalled = false;
  hijackCalled = false;
  matchTime = 0;
  ads = false;
  muted = false;
  taggedOut = false;
  smokeCount = 2;
  empCount = 2;
  yaw = Math.PI;
  pitch = 0;
  px = 2.2;
  pz = 38;
  vx = 0;
  vz = 0;
  fireHeld = false;
  fireCd = 0;
  burstLeft = 0;
  recoil = 0;
  shake = 0;
  hitMarker = 0;
  radio: string[] = [];
  damageDirs: number[] = [];
  prompt = "";
  allyScore = 0;
  rivalScore = 0;
  wave = 0;
  waveTimer = 0;
  gpsEnabled = false;
  gpsLabel = "Free roam";
  arLive = false;
  arFallback = false;
  cameraStatus = "STANDBY";
  gyroOn = false;
  cameraLive = false;
  cameraBlocked = false;
  toast = "";
  toastUntil = 0;
  squadLabel = "";
  localTeam: "ally" | "rival" = "ally";
  matchActive = false;
  encounter: EncounterSpec | null = null;
  victory = false;
  passXp = loadPassProgress().xp;
  smokeFx = false;
  empFx = 0;
  cameraFacing: "environment" | "user" = "environment";
  gyroZero = { yaw: 0, pitch: 0 };
  piUser = "Guest Operator";
  demoMode = true;
  founderPass = false;
  inCover = false;
  titleTime = 0;
  empStun = 0;

  private keys = new Set<string>();
  private moveStick = { x: 0, y: 0 };
  private lookDelta = { x: 0, y: 0 };
  private fighters: Fighter[] = [];
  private drones: DroneUnit[] = [];
  private nodes: NodeUnit[] = [];
  private crates: CrateUnit[] = [];
  private particles: Particle[] = [];
  private smokes: SmokeCloud[] = [];
  private tracers: Array<{ line: THREE.Line; life: number }> = [];
  private tagger: TaggerView | null = null;
  private warden: {
    root: THREE.Group;
    view: OperatorView;
    weakPoints: THREE.Object3D[];
    rotors: THREE.Object3D[];
    hp: number;
    max: number;
    alive: boolean;
    fireCd: number;
  } | null = null;
  private reconDeployed = false;
  private lastReconXpAt = -999;
  private gunsmithStage: THREE.Group | null = null;
  private clock = new THREE.Clock();
  private raf = 0;
  private gyro: GyroState = { alpha: 0, beta: 90, gamma: 0, active: false };
  private stopGyro: (() => void) | null = null;
  private cameraSession: CameraSession | null = null;
  private gps: GpsSession = createGpsSession();
  private video: HTMLVideoElement;
  private canvas: HTMLCanvasElement;
  private hudListeners = new Set<(hud: HudSnapshot) => void>();
  private radioCd = 0;
  private pointerLocked = false;
  private disposed = false;
  private arProps = new THREE.Group();
  private lastHudAt = 0;
  private softwareGl = false;
  private showcase: ShowcaseRig | null = null;
  private shadowCatcher: THREE.Mesh | null = null;
  private gunsmithTagger: TaggerView | null = null;
  private lasers: THREE.Line[] = [];
  private victoryTimer = 0;
  private matchRemotes: RemoteActor[] = [];
  private onRemoteHit: ((playerId: string, damage: number) => void) | null = null;
  private appliedHits = new Set<string>();

  constructor(handles: EngineHandles) {
    this.canvas = handles.canvas;
    this.video = handles.video;
    const probeCanvas = document.createElement("canvas");
    const probe = probeCanvas.getContext("webgl2") ?? probeCanvas.getContext("webgl");
    this.softwareGl = probe ? isSoftwareGl(probe) : true;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    this.softwareGl = isSoftwareGl(this.renderer.getContext());
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.78;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor(0x000000, 0);

    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 600);
    this.lighting = createLighting(this.scene, this.renderer);
    this.district = buildDistrict(this.mats);
    this.district.group.visible = false;
    this.scene.add(this.district.group);
    this.scene.add(this.arProps);
    this.assets = new AssetRegistry(this.mats);
    this.assets.onAssetsReady = () => this.refreshLoadedWeapons();
    this.showcase = createShowcase(this.assets, this.mats);
    this.scene.add(this.showcase.group);
    this.shadowCatcher = new THREE.Mesh(
      new THREE.CircleGeometry(22, 48),
      new THREE.ShadowMaterial({ opacity: 0.28 }),
    );
    this.shadowCatcher.rotation.x = -Math.PI / 2;
    this.shadowCatcher.receiveShadow = true;
    this.shadowCatcher.visible = false;
    this.scene.add(this.shadowCatcher);
    this.bindInput();
    this.spawnNodes();
    this.attachTagger();
    void this.assets.preload().then(() => {
      this.attachTagger();
      this.refreshShowcase();
    });
    void this.assets.ensureWeapon("viper");
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
    this.publishDebug();
  }

  onHud(listener: (hud: HudSnapshot) => void): () => void {
    this.hudListeners.add(listener);
    listener(this.snapshot());
    return () => this.hudListeners.delete(listener);
  }

  setLoadout(loadout: LoadoutState): void {
    this.loadout = loadout;
    this.founderPass = loadout.founderPass;
    this.attachTagger();
    void this.assets.ensureWeapon(loadout.weapon).then(() => {
      this.attachTagger();
      if (this.screen === "loadout") this.syncGunsmith(true);
    });
    if (this.screen === "loadout") this.syncGunsmith(true);
    const weapon = resolvedWeapon(loadout);
    this.mag = weapon.magSize;
  }

  setIdentity(name: string, demo: boolean): void {
    this.piUser = name;
    this.demoMode = demo;
    this.emitHud(true);
  }

  setScreen(screen: Screen): void {
    this.screen = screen;
    if (screen !== "play") {
      this.playing = false;
      document.exitPointerLock?.();
      this.video.style.opacity = "0";
      this.district.group.visible = false;
      this.clearActors();
      for (const crate of this.crates) this.scene.remove(crate.mesh);
      this.crates = [];
      if (this.tagger) this.tagger.root.visible = false;
      this.arLive = false;
      this.arFallback = false;
      this.cameraLive = false;
      this.cameraBlocked = false;
      this.matchActive = false;
      this.squadLabel = "";
      this.matchRemotes = [];
      if (this.cameraSession) {
        stopCamera(this.cameraSession);
        this.cameraSession = null;
      }
      if (this.shadowCatcher) this.shadowCatcher.visible = false;
      if (this.showcase) this.showcase.group.visible = screen === "store" || screen === "about" || screen === "privacy";
      this.syncGunsmith(screen === "loadout");
      if (screen === "loadout") {
        void this.assets.ensureWeapon(this.loadout.weapon).then(() => {
          if (this.screen === "loadout") this.syncGunsmith(true);
        });
      }
      this.lighting.sky.visible = false;
      setStudioLighting(this.scene, this.lighting, true);
      this.renderer.toneMappingExposure = 0.78;
      this.scene.background = screen === "map" ? null : new THREE.Color(0x0c1016);
      void releaseWakeLock();
    }
    this.emitHud(true);
  }

  async startMode(mode: BattleMode, encounter: EncounterSpec | null = null): Promise<void> {
    this.mode = mode;
    this.encounter = encounter;
    this.victory = false;
    this.victoryTimer = 0;
    this.screen = "play";
    this.playing = true;
    void requestWakeLock();
    this.cameraBlocked = mode === "ar";
    this.cameraStatus = mode === "ar" ? "REQUESTING CAMERA" : "REGULAR MODE";
    this.emitHud(true);
    void this.audio.unlock();
    const arReady = mode === "ar" ? this.enableAr() : Promise.resolve(this.disableAr());
    await this.assets.ensureCombatAssets(this.loadout.weapon);
    this.attachTagger();
    if (this.tagger) this.tagger.root.visible = true;
    this.resetMatch(mode);
    this.emitHud(true);
    await arReady;
    this.storyChapter = loadStory().chapter;
    this.lowAmmoCalled = false;
    this.hijackCalled = false;
    this.matchTime = 0;
    const startBeat = beatLine("start", this.storyChapter);
    this.pushRadio(`${startBeat.speaker} · ${startBeat.line}`);
    if (encounter) this.pushRadio(`JUNE · ${encounter.name}`);
    this.emitHud(true);
  }

  async startEncounter(encounter: EncounterSpec, mode: BattleMode = "skirmish"): Promise<void> {
    await this.startMode(mode, encounter);
  }

  prepareMatch(team: "ally" | "rival", label: string, remotes: RemoteActor[]): void {
    this.localTeam = team;
    this.squadLabel = label;
    this.matchActive = true;
    this.matchRemotes = remotes;
  }

  clearMatch(): void {
    this.matchActive = false;
    this.squadLabel = "";
    this.localTeam = "ally";
    this.matchRemotes = [];
    this.onRemoteHit = null;
    this.appliedHits.clear();
  }

  bindRemoteHit(handler: ((playerId: string, damage: number) => void) | null): void {
    this.onRemoteHit = handler;
  }

  localPose(): RemoteActor {
    return {
      id: "local",
      name: this.loadout.callsign,
      team: this.localTeam,
      x: this.px,
      z: this.pz,
      yaw: this.yaw,
      hp: this.health,
      tagged: this.taggedOut,
    };
  }

  syncRemotes(remotes: RemoteActor[]): void {
    this.matchRemotes = remotes;
    if (!this.playing) return;
    for (const remote of remotes) {
      let fighter = this.fighters.find((item) => item.playerId === remote.id);
      if (!fighter) {
        this.spawnFighter(remote.team, remote.name, remote.x, remote.z, remote.team, true, remote.id);
        fighter = this.fighters.find((item) => item.playerId === remote.id);
      }
      if (!fighter) continue;
      fighter.team = remote.team;
      fighter.name = remote.name;
      fighter.remoteX = remote.x;
      fighter.remoteZ = remote.z;
      fighter.remoteYaw = remote.yaw;
      fighter.hp = remote.hp;
      fighter.tagged = remote.tagged;
      fighter.view.root.visible = !remote.tagged;
      fighter.hit.visible = !remote.tagged;
    }
  }

  applyMatchHits(hits: MatchHit[], localId: string): void {
    for (const hit of hits) {
      if (hit.to !== localId || this.appliedHits.has(hit.id)) continue;
      this.appliedHits.add(hit.id);
      const from = this.matchRemotes.find((remote) => remote.id === hit.from);
      this.hurtPlayer(hit.damage, from?.x ?? this.px, from?.z ?? this.pz);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.audio.setMuted(muted);
  }

  setAds(ads: boolean): void {
    this.ads = ads;
  }

  setFire(held: boolean): void {
    this.fireHeld = held;
    if (held) {
      this.tryFire();
    }
  }

  reload(): void {
    const weapon = resolvedWeapon(this.loadout);
    if (this.reloading > 0 || this.mag >= weapon.magSize || this.reserve <= 0) {
      return;
    }
    this.reloadDuration = weapon.reloadTime;
    this.reloading = weapon.reloadTime;
    this.audio.reload();
    this.pushRadio(`NOVA · ${calloutFor("reload", "")}`);
  }

  throwSmoke(): void {
    if (!this.playing || this.smokeCount <= 0) {
      return;
    }
    this.smokeCount -= 1;
    this.audio.smokePop();
    const fx = this.px - Math.sin(this.yaw) * 8;
    const fz = this.pz - Math.cos(this.yaw) * 8;
    const group = new THREE.Group();
    group.position.set(fx, 0.4, fz);
    const puffs: SmokePuff[] = [];
    for (let i = 0; i < 12; i += 1) {
      const radius = 0.55 + Math.random() * 0.7;
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(radius, 10, 10),
        new THREE.MeshStandardMaterial({
          color: 0xd8d2c6,
          transparent: true,
          opacity: 0.22 + Math.random() * 0.12,
          roughness: 1,
          depthWrite: false,
        }),
      );
      mesh.position.set((Math.random() - 0.5) * 2.2, 0.5 + Math.random() * 1.1, (Math.random() - 0.5) * 2.2);
      group.add(mesh);
      puffs.push({
        mesh,
        vx: (Math.random() - 0.5) * 0.35,
        vy: 0.28 + Math.random() * 0.32,
        vz: (Math.random() - 0.5) * 0.35,
      });
    }
    this.scene.add(group);
    this.smokes.push({ group, puffs, life: 8, x: fx, z: fz });
    this.smokeFx = true;
    this.pushRadio(`MASON · ${calloutFor("smoke", "")}`);
  }

  throwEmp(): void {
    if (!this.playing || this.empCount <= 0) {
      return;
    }
    this.empCount -= 1;
    this.audio.empPulse();
    this.empStun = 3.2;
    this.empFx = 1.4;
    this.shake = 0.25;
    for (const drone of this.drones) {
      if (!drone.alive) continue;
      const d = Math.hypot(drone.x - this.px, drone.z - this.pz);
      if (d < 16) {
        drone.hp -= 28;
        this.burst(drone.x, drone.y, drone.z, 0xffe0a0, 10);
      }
    }
    for (const fighter of this.fighters) {
      if (fighter.tagged || fighter.team !== "rival") continue;
      const d = Math.hypot(fighter.x - this.px, fighter.z - this.pz);
      if (d < 12) {
        fighter.mind.telegraph = 2.4;
        fighter.fireCd = 2.4;
      }
    }
    this.pushRadio("NOVA · EMP pulse out. Shields dropping.");
  }

  setMoveStick(x: number, y: number): void {
    this.moveStick.x = x;
    this.moveStick.y = y;
  }

  addLook(dx: number, dy: number): void {
    this.lookDelta.x += dx;
    this.lookDelta.y += dy;
  }

  toggleGps(): void {
    this.gpsEnabled = !this.gpsEnabled;
    if (this.gpsEnabled) {
      startGps(this.gps, (fix) => {
        if (!this.gps.origin) return;
        const offset = offsetMeters(this.gps.origin, fix);
        const next = resolveCollision(offset.x, offset.z + 30, 0.4, this.district.colliders);
        this.px = next.x;
        this.pz = next.z;
        this.gpsLabel = `GPS ±${fix.accuracy.toFixed(0)}m`;
      });
      this.gpsLabel = "Acquiring GPS…";
    } else {
      stopGps(this.gps);
      this.gpsLabel = "Free roam";
    }
  }

  interact(): void {
    const near = this.nodes.find((node) => Math.hypot(node.state.x - this.px, node.state.z - this.pz) < 4.2);
    if (near) {
      this.prompt = `Recalibrating ${near.state.label}`;
    }
    const crate = this.crates.find((item) => !item.taken && Math.hypot(item.x - this.px, item.z - this.pz) < 2.2);
    if (crate) this.takePickup(crate);
  }

  switchSlot(slot: WeaponSlot): void {
    const id = this.loadout[slot];
    this.equipWeapon(id);
  }

  swapSidearm(): void {
    this.equipWeapon(this.loadout.weapon === this.loadout.sidearm ? this.loadout.primary : this.loadout.sidearm);
  }

  setPracticePreview(on: boolean): void {
    this.practicePreview = on && !this.cameraLive;
    this.cameraBlocked = this.mode === "ar" && !this.cameraLive && !this.practicePreview;
    if (this.practicePreview) {
      this.cameraStatus = "CAMERA-OFF PRACTICE PREVIEW";
      this.restagePracticeStreet();
    }
    this.emitHud(true);
  }

  private equipWeapon(id: WeaponId): void {
    if (!WEAPONS[id]) return;
    this.ammoBank[this.loadout.weapon] = { mag: this.mag, reserve: this.reserve };
    this.loadout = { ...this.loadout, weapon: id };
    const weapon = resolvedWeapon(this.loadout);
    const saved = this.ammoBank[id];
    this.mag = saved?.mag ?? weapon.magSize;
    this.reserve = saved?.reserve ?? weapon.reserveMax;
    this.reloading = 0;
    this.attachTagger();
    void this.assets.ensureWeapon(id).then(() => {
      this.attachTagger();
      if (this.tagger) this.tagger.root.visible = this.playing;
    });
    if (this.tagger) this.tagger.root.visible = this.playing;
    this.emitHud(true);
  }

  private takePickup(crate: CrateUnit): void {
    crate.taken = true;
    crate.mesh.visible = false;
    const weapon = resolvedWeapon(this.loadout);
    if (crate.kind === "ammo" || crate.kind === "supply" || crate.kind === "drop") {
      this.reserve = Math.min(weapon.reserveMax, this.reserve + Math.ceil(weapon.reserveMax * 0.35));
    }
    if (crate.kind === "armor" || crate.kind === "supply" || crate.kind === "drop") {
      this.shield = Math.min(80, this.shield + 25);
    }
    if (crate.kind === "medkit" || crate.kind === "drop") {
      this.health = Math.min(100, this.health + 35);
    }
    if (crate.kind === "supply" || crate.kind === "drop") {
      this.smokeCount = Math.min(3, this.smokeCount + 1);
      this.empCount = Math.min(3, this.empCount + 1);
      this.pulseCount = Math.min(2, this.pulseCount + 1);
    }
    this.audio.nodeChime();
    if (crate.kind === "ammo" || crate.kind === "drop" || crate.kind === "supply") {
      noteCrate();
      const intel = unlockNextIntel();
      if (intel.unlocked) {
        const line = beatLine("intel", this.storyChapter);
        this.pushRadio(`${line.speaker} · ${line.line} File ${intel.unlocked}.`);
      }
    }
    this.pushRadio(
      crate.kind === "ammo"
        ? "NOVA · Ammo crate: reserve restocked."
        : crate.kind === "armor"
          ? "NOVA · Armor plates equipped."
          : crate.kind === "medkit"
            ? "JUNE · Medkit used."
            : "JUNE · Supply drop: ammo, armor, medkit, throwables.",
    );
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.stopGyro?.();
    if (this.cameraSession) stopCamera(this.cameraSession);
    stopGps(this.gps);
    this.audio.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  snapshot(): HudSnapshot {
    const copy = chapterCopy(this.chapter);
    const weapon = resolvedWeapon(this.loadout);
    const blips: MinimapBlip[] = [
      { x: this.px, z: this.pz, kind: "player" },
      ...this.fighters
        .filter((f) => !f.tagged)
        .map((f) => ({ x: f.x, z: f.z, kind: f.team, owner: f.team })),
      ...this.drones.filter((d) => d.alive).map((d) => ({ x: d.x, z: d.z, kind: "drone" as const })),
      ...this.nodes.map((n) => ({ x: n.state.x, z: n.state.z, kind: "node" as const, owner: n.state.owner })),
      ...this.crates.filter((c) => !c.taken).map((c) => ({
        x: c.x,
        z: c.z,
        kind: (c.kind === "ammo" ? "ammo" : c.kind === "medkit" ? "medkit" : c.kind === "armor" ? "armor" : c.kind === "drop" ? "drop" : "crate") as MinimapBlip["kind"],
      })),
    ];
    if (this.warden?.alive) {
      blips.push({ x: this.warden.root.position.x, z: this.warden.root.position.z, kind: "boss" });
    }
    return {
      screen: this.screen,
      playing: this.playing,
      mode: this.mode,
      chapter: this.chapter,
      chapterTitle:
        this.mode === "ar"
          ? "Live Camera AR Battle"
          : this.matchActive
            ? "Squad Match"
            : this.mode === "skirmish"
              ? "Regular Mode"
              : copy.title,
      objective: this.objectiveText(),
      health: this.health,
      shield: this.shield,
      heat: this.heat,
      mag: this.mag,
      reserve: this.reserve,
      reloading: this.reloading > 0,
      ads: this.ads,
      muted: this.muted,
      taggedOut: this.taggedOut,
      smoke: this.smokeCount,
      emp: this.empCount,
      radio: this.radio.slice(-4),
      damageDirs: this.damageDirs,
      nodes: this.nodes.map((n) => ({ ...n.state })),
      minimap: blips,
      playerX: this.px,
      playerZ: this.pz,
      yaw: this.yaw,
      allyScore: this.allyScore,
      rivalScore: this.rivalScore,
      wave: this.wave,
      bossHp: this.warden?.alive ? this.warden.hp : null,
      bossMax: this.warden?.alive ? this.warden.max : null,
      gpsEnabled: this.gpsEnabled,
      gpsLabel: this.gps.error ?? this.gpsLabel,
      arLive: this.arLive,
      arFallback: this.arFallback,
      cameraStatus: this.cameraStatus,
      gyroOn: this.gyroOn,
      cameraLive: this.cameraLive,
      cameraBlocked: this.cameraBlocked,
      practicePreview: this.practicePreview,
      squadLabel: this.squadLabel,
      fireMode: weapon.fireMode,
      reloadProgress: this.reloading > 0 ? 1 - this.reloading / Math.max(0.01, this.reloadDuration) : 0,
      lowAmmo: this.mag <= Math.max(1, Math.ceil(weapon.magSize * 0.25)),
      kills: this.kills,
      deaths: this.deaths,
      respawnIn: this.respawnIn,
      scoreboard: [
        { name: this.loadout.callsign, team: this.localTeam, kills: this.kills, deaths: this.deaths, score: this.allyScore },
        ...this.fighters
          .filter((fighter) => fighter.human)
          .map((fighter) => ({ name: fighter.name, team: fighter.team, kills: 0, deaths: fighter.tagged ? 1 : 0, score: 0 })),
      ],
      slots: (["primary", "secondary", "sidearm"] as const).map((slot) => {
        const id = this.loadout[slot];
        return { slot, id, name: WEAPONS[id]?.name ?? id, active: this.loadout.weapon === id };
      }),
      encounterId: this.encounter?.id ?? null,
      encounterName: this.encounter?.name ?? "",
      victory: this.victory,
      passXp: this.passXp,
      passLevel: passLevelFromXp(this.passXp),
      smokeFx: this.smokeFx,
      empFx: this.empFx > 0,
      weaponName: weapon.name,
      callsign: this.loadout.callsign,
      skin: this.loadout.skin,
      inCover: this.inCover,
      hitMarker: this.hitMarker > 0,
      lowArmor: this.health + this.shield < 35,
      prompt: this.prompt,
      toast: this.toastUntil > performance.now() ? this.toast : "",
      founderPass: this.founderPass,
      piUser: this.piUser,
      demoMode: this.demoMode,
    };
  }

  private objectiveText(): string {
    if (this.mode === "skirmish") {
      return this.matchActive
        ? `Squad match ${this.squadLabel}: move, take cover, and tag the other squad.`
        : "Regular Mode: hold more Relay Nodes than the rival squad.";
    }
    if (this.mode === "holdout") {
      return this.warden?.alive
        ? "District Commander on station — break the visor line."
        : `Wave Holdout ${Math.max(1, this.wave)} / 3 — keep the plaza clear.`;
    }
    if (this.mode === "ar") {
      if (this.victory) return "Encounter clear. Relay flipped to Allied control.";
      if (this.encounter) return this.encounter.name;
      return this.cameraLive
        ? "Live Camera AR: turn and aim with your phone. Tag rival operators."
        : this.practicePreview
          ? "Camera-Off Practice Preview — not a live camera view."
          : "Live Camera AR needs the device camera.";
    }
    return chapterCopy(this.chapter).objective;
  }

  private resetMatch(mode: BattleMode): void {
    this.clearActors();
    this.health = 100;
    this.shield = 60;
    this.heat = 0;
    this.taggedOut = false;
    this.smokeCount = 2;
    this.empCount = 2;
    this.allyScore = 0;
    this.rivalScore = 0;
    this.wave = 0;
    this.chapter = mode === "campaign" ? 1 : mode === "holdout" ? 3 : 2;
    this.ammoBank = {};
    this.equipWeapon(this.loadout.primary);
    const weapon = resolvedWeapon(this.loadout);
    this.mag = weapon.magSize;
    this.reserve = weapon.reserveMax;
    this.kills = 0;
    this.deaths = 0;
    this.pulseCount = 1;
    this.dropTimer = 16;
    this.px = mode === "ar" ? 0 : this.localTeam === "rival" ? -2.2 : this.district.spawn.x;
    this.pz = mode === "ar" ? 0 : this.localTeam === "rival" ? -28 : this.district.spawn.z;
    this.yaw = mode === "ar" ? 0 : this.localTeam === "rival" ? 0 : this.district.spawn.yaw;
    this.pitch = mode === "ar" ? -0.52 : 0;
    if (mode === "ar" && this.practicePreview) this.pitch = this.practicePitch();
    this.smokeFx = false;
    this.empFx = 0;
    for (const node of this.nodes) {
      node.state.owner = "neutral";
      node.state.progress = 0;
      node.state.contested = false;
      node.view.root.visible = mode !== "ar";
    }
    this.district.group.visible = mode !== "ar";
    this.reconDeployed = false;
    this.spawnCrates();
    if (mode === "ar") {
      this.spawnArEncounter();
      if (this.matchActive) {
        for (const remote of this.matchRemotes) {
          this.spawnFighter(remote.team, remote.name, remote.x, remote.z, remote.team, true, remote.id);
        }
      }
    } else if (this.matchActive) {
      this.spawnMatchSquads();
    } else if (mode === "skirmish" || mode === "campaign") {
      this.spawnSquads(3, 2);
    } else if (mode === "holdout") {
      this.spawnSquads(2, 2);
      this.beginWave(1);
    } else {
      this.spawnSquads(2, 1);
    }
  }

  private spawnArEncounter(): void {
    const kind = this.encounter?.kind ?? "drones";
    this.spawnFighter("ally", "Rook", 1.5, -3.6);
    this.spawnFighter("ally", "Mesa", -1.7, -3.8, "female");
    if (kind === "boss") {
      this.spawnWarden();
      this.warden!.root.position.set(0, 0, -8.2);
      return;
    }
    if (kind === "supply") {
      this.spawnFighter("rival", "Hale", 0, -7.2);
      return;
    }
    if (kind === "patrol") {
      this.spawnSquads(3, 0);
      return;
    }
    if (kind === "node" || kind === "sponsor") {
      this.spawnSquads(2, 0);
      this.spawnFighter("rival", "Pike", 2.4, -6.4);
      const node = this.assets.node();
      node.root.position.set(this.camera.aspect < 0.9 ? -0.35 : -1.55, 0, -4.6);
      node.root.scale.setScalar(0.92);
      node.root.updateMatrixWorld(true);
      const nodeBox = new THREE.Box3().setFromObject(node.root);
      if (Number.isFinite(nodeBox.min.y)) node.root.position.y -= nodeBox.min.y;
      this.arProps.add(node.root);
      return;
    }
    this.spawnSquads(2, 0);
  }

  private spawnMatchSquads(): void {
    const allyHumans = (this.localTeam === "ally" ? 1 : 0) + this.matchRemotes.filter((remote) => remote.team === "ally").length;
    const rivalHumans = (this.localTeam === "rival" ? 1 : 0) + this.matchRemotes.filter((remote) => remote.team === "rival").length;
    this.spawnSquads(Math.max(0, 3 - rivalHumans), Math.max(0, 3 - allyHumans));
    for (const remote of this.matchRemotes) {
      this.spawnFighter(remote.team, remote.name, remote.x, remote.z, remote.team, true, remote.id);
    }
  }

  private spawnSquads(rivals: number, allies: number): void {
    for (let i = 0; i < allies; i += 1) {
      this.spawnFighter("ally", ALLY_NAMES[i] ?? `Ally ${i + 1}`, this.px + 2 + i, this.pz + 2);
    }
    for (let i = 0; i < rivals; i += 1) {
      const angle = (i / Math.max(1, rivals)) * Math.PI * 1.2 - 0.6;
      const radius = this.mode === "ar" ? 3.4 : 0;
      const x = this.mode === "ar" ? Math.sin(angle) * radius * 0.55 : -6 + i * 6;
      const z = this.mode === "ar" ? -6.4 - Math.cos(angle) * 0.8 : 8 - i * 4;
      this.spawnFighter("rival", RIVAL_NAMES[i] ?? `Rival ${i + 1}`, x, z);
    }
  }

  private practicePitch(): number {
    const ndcY = 1 - 2 * PRACTICE_HORIZON;
    const half = Math.tan(THREE.MathUtils.degToRad(PRACTICE_FOV) / 2);
    return Math.atan(-ndcY * half);
  }

  private arStreetAnchor(team: "ally" | "rival", name: string, x: number, _z: number): { x: number; z: number } {
    if (this.practicePreview) {
      const portrait = this.camera.aspect < 0.9;
      if (team === "ally") {
        if (name === "Mesa") return { x: portrait ? -0.62 : -1.25, z: -9.35 };
        return { x: portrait ? 0.58 : 1.15, z: -9.7 };
      }
      if (name === "Voss" || name === "Hale") return { x: portrait ? -0.28 : -0.45, z: -10.45 };
      if (name === "Keene") return { x: portrait ? 0.32 : 0.75, z: -10.85 };
      if (name === "Pike") return { x: 0.12, z: -11.2 };
      const lane = Math.max(portrait ? -0.7 : -1.35, Math.min(portrait ? 0.7 : 1.35, x || 0.4));
      return { x: lane, z: -10.6 };
    }
    const portrait = this.camera.aspect < 0.9;
    if (team === "ally") {
      const left = name === "Mesa";
      return { x: portrait ? (left ? -0.48 : 0.48) : left ? -1.15 : 1.05, z: -1.95 };
    }
    const limit = portrait ? 0.58 : 1.45;
    return { x: Math.max(-limit, Math.min(limit, x || (portrait ? 0.32 : 0.7))), z: portrait ? -2.15 : -2.25 };
  }

  private restagePracticeStreet(): void {
    this.px = 0;
    this.pz = 0;
    this.yaw = 0;
    this.pitch = this.practicePitch();
    this.camera.fov = PRACTICE_FOV;
    this.camera.updateProjectionMatrix();
    for (const fighter of this.fighters) {
      const placed = this.arStreetAnchor(fighter.team, fighter.name, fighter.x, fighter.z);
      fighter.x = placed.x;
      fighter.z = placed.z;
      fighter.remoteX = placed.x;
      fighter.remoteZ = placed.z;
      fighter.view.root.position.set(placed.x, 0, placed.z);
      this.groundActor(fighter.view.root);
      fighter.hit.position.set(placed.x, 1.2, placed.z);
    }
    const portrait = this.camera.aspect < 0.9;
    this.crates.forEach((crate, index) => {
      const spot = PRACTICE_CRATE_SPOTS[index];
      if (!spot) return;
      const x = portrait ? Math.max(-0.72, Math.min(0.72, spot.x * 0.48)) : spot.x;
      crate.x = x;
      crate.z = spot.z;
      crate.mesh.position.set(x, 0, spot.z);
      this.fitPracticeCrate(crate.mesh, crate.kind);
    });
    if (this.shadowCatcher) {
      this.shadowCatcher.visible = true;
      this.shadowCatcher.position.set(0, 0.008, -10.6);
      this.shadowCatcher.scale.setScalar(1);
    }
  }

  private fitPracticeCrate(mesh: THREE.Group, kind: PickupKind | "case" | "grenade" | "loose" | "supply"): void {
    mesh.scale.setScalar(1);
    mesh.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(mesh);
    const size = box.getSize(new THREE.Vector3());
    const span = Math.max(size.x, size.z, 0.01);
    const small = kind === "grenade" || kind === "loose" || /grenade|loose/.test(mesh.name);
    const target = small ? Math.min(0.28, Math.max(0.12, span)) : Math.min(0.68, Math.max(0.42, span));
    mesh.scale.setScalar(target / span);
    mesh.updateMatrixWorld(true);
    const seated = new THREE.Box3().setFromObject(mesh);
    if (Number.isFinite(seated.min.y)) mesh.position.y -= seated.min.y;
  }

  private spawnFighter(
    team: "ally" | "rival",
    name: string,
    x: number,
    z: number,
    role: "ally" | "rival" | "female" = team,
    human = false,
    playerId: string | null = null,
  ): void {
    const view = this.assets.operator(team, role);
    const placed = this.mode === "ar" ? this.arStreetAnchor(team, name, x, z) : { x, z };
    const pos = resolveCollision(placed.x, placed.z, 0.4, this.mode === "ar" ? [] : this.district.colliders);
    view.root.position.set(pos.x, 0, pos.z);
    this.groundActor(view.root);
    this.scene.add(view.root);
    const hit = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 8, 8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hit.position.set(pos.x, 1.2, pos.z);
    hit.userData = { kind: "fighter", id: `${team}-${name}` };
    this.scene.add(hit);
    this.fighters.push({
      id: `${team}-${name}`,
      name,
      team,
      x: pos.x,
      z: pos.z,
      yaw: 0,
      hp: 100,
      shield: 30,
      tagged: false,
      respawn: 0,
      fireCd: 0.4,
      mind: createMind(),
      view,
      hit,
      human,
      playerId,
      remoteX: pos.x,
      remoteZ: pos.z,
      remoteYaw: 0,
    });
  }

  private spawnDroneWave(count: number, assault: boolean): void {
    for (let i = 0; i < count; i += 1) {
      const view = this.assets.drone(assault || i % 2 === 1);
      const angle = (i / Math.max(1, count)) * Math.PI * 2;
      const x = this.mode === "ar" ? (i === 0 ? 1.4 : Math.sin(angle) * 5.1) : -10 + i * 8;
      const z = this.mode === "ar" ? (i === 0 ? -4.4 : Math.cos(angle) * 5.1 - 0.6) : 6 + (i % 3) * 5;
      if (this.mode === "ar") view.root.scale.multiplyScalar(1.45);
      view.root.position.set(x, this.mode === "ar" ? 2.55 : 3.4, z);
      this.scene.add(view.root);
      const hit = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 8, 8),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      hit.position.copy(view.root.position);
      hit.userData = { kind: "drone", id: `drone-${this.drones.length}` };
      this.scene.add(hit);
      this.drones.push({
        id: `drone-${this.drones.length}`,
        assault: assault || i % 2 === 1,
        x,
        y: this.mode === "ar" ? 2.55 : 3.4,
        z,
        hp: assault ? 70 : 46,
        fireCd: 1 + Math.random(),
        view,
        hit,
        alive: true,
      });
    }
  }

  private spawnWarden(): void {
    const view = this.assets.commander();
    view.root.position.set(0, 0, this.mode === "ar" ? -8.2 : 0);
    this.groundActor(view.root);
    view.play?.("Idle_Gun_Pointing");
    this.scene.add(view.root);
    this.warden = {
      root: view.root,
      view,
      weakPoints: [],
      rotors: [],
      hp: 520,
      max: 520,
      alive: true,
      fireCd: 1.5,
    };
    this.audio.wardenHorn();
    const boss = beatLine("boss", this.storyChapter);
    this.pushRadio(`${boss.speaker} · ${boss.line}`);
    this.chapter = 3;
  }

  deployRecon(): void {
    if (!this.playing || this.reconDeployed) return;
    this.reconDeployed = true;
    this.spawnDroneWave(1, false);
    const drone = this.drones[this.drones.length - 1];
    if (drone) {
      drone.view.root.scale.multiplyScalar(0.42);
      drone.y = 2.15;
      drone.hp = 24;
    }
    this.pushRadio("NOVA · Recon ping deployed. Survey drone is painting contacts.");
    if (this.matchTime - this.lastReconXpAt >= 8) {
      this.grantPassXp(15);
      this.lastReconXpAt = this.matchTime;
    }
    this.showToast("Recon ping · contacts painted");
  }

  private spawnNodes(): void {
    for (const state of this.district.nodes) {
      const view = this.assets.node();
      view.root.position.set(state.x, 0, state.z);
      view.root.visible = false;
      this.scene.add(view.root);
      this.nodes.push({ state: { ...state }, view });
    }
  }

  private spawnCrates(): void {
    for (const crate of this.crates) {
      this.scene.remove(crate.mesh);
    }
    const spots =
      this.mode === "ar"
        ? [
            { x: 1.15, z: -1.85, kind: "ammo" as const },
            { x: -1.2, z: -2.05, kind: "medkit" as const },
            { x: 0.15, z: -2.45, kind: "armor" as const },
            { x: -0.35, z: -2.85, kind: "drop" as const },
          ]
        : this.district.crateSpots.map((spot, index) => ({
            x: spot.x,
            z: spot.z,
            kind: (["ammo", "armor", "medkit", "supply"] as PickupKind[])[index % 4],
          }));
    this.crates = spots.map((spot) => {
      const mesh = this.assets.crate(spot.kind);
      mesh.position.set(spot.x, 0, spot.z);
      this.scene.add(mesh);
      return { x: spot.x, z: spot.z, taken: false, kind: spot.kind, mesh };
    });
    if (this.mode === "ar") {
      const extras: Array<{ x: number; z: number; kind: "case" | "grenade" | "loose" | "supply" }> = [
        { x: 1.55, z: -2.15, kind: "loose" },
        { x: -1.55, z: -2.35, kind: "grenade" },
        { x: 0.7, z: -2.7, kind: "case" },
        { x: -0.75, z: -2.65, kind: "supply" },
      ];
      for (const extra of extras) {
        const mesh = this.assets.crate(extra.kind);
        mesh.position.set(extra.x, 0, extra.z);
        this.scene.add(mesh);
        this.crates.push({ x: extra.x, z: extra.z, taken: true, kind: extra.kind === "supply" ? "supply" : "ammo", mesh });
      }
    } else {
      const extras: Array<{ x: number; z: number; kind: "case" | "grenade" | "loose" }> = [
        { x: this.px + 2.4, z: this.pz - 1.6, kind: "loose" },
        { x: this.px - 2.2, z: this.pz - 2.1, kind: "grenade" },
        { x: this.px + 0.6, z: this.pz - 3.2, kind: "case" },
      ];
      for (const extra of extras) {
        const mesh = this.assets.crate(extra.kind);
        mesh.position.set(extra.x, 0, extra.z);
        this.scene.add(mesh);
        this.crates.push({ x: extra.x, z: extra.z, taken: true, kind: "ammo", mesh });
      }
    }
  }

  private tickSupplyDrop(dt: number): void {
    this.dropTimer -= dt;
    this.respawnIn = Math.max(0, this.respawnIn - dt);
    if (this.dropTimer > 0 || !this.playing) return;
    this.dropTimer = 22;
    const x = this.px + (Math.random() - 0.5) * 8;
    const z = this.pz - 6 - Math.random() * 4;
    const mesh = this.assets.crate("drop");
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);
    this.crates.push({ x, z, taken: false, kind: "drop", mesh });
    const drop = beatLine("drop", this.storyChapter);
    this.pushRadio(`${drop.speaker} · ${drop.line}`);
  }

  private clearActors(): void {
    for (const fighter of this.fighters) {
      this.scene.remove(fighter.view.root);
      this.scene.remove(fighter.hit);
    }
    for (const drone of this.drones) {
      this.scene.remove(drone.view.root);
      this.scene.remove(drone.hit);
    }
    if (this.warden) {
      this.scene.remove(this.warden.root);
    }
    this.fighters = [];
    this.drones = [];
    this.warden = null;
    while (this.arProps.children.length) {
      this.arProps.remove(this.arProps.children[0]);
    }
  }

  private attachTagger(): void {
    if (this.tagger) {
      this.camera.remove(this.tagger.root);
    }
    this.tagger = this.assets.tagger(this.loadout.skin, this.loadout.weapon, this.loadout);
    const real = this.tagger.root.userData.forward === "z+";
    const length = Number(this.tagger.root.userData.length ?? 0.72);
    this.tagger.root.position.set(0.22, -0.22, real ? -Math.max(0.48, length * 0.62) : -0.42);
    this.tagger.root.rotation.set(0, real ? Math.PI : 0, 0);
    this.tagger.root.scale.setScalar(real ? (this.loadout.weapon === "kobra" ? 1.15 : 0.82) : 1);
    this.camera.add(this.tagger.root);
    if (!this.camera.parent) {
      this.scene.add(this.camera);
    }
  }

  private async enableAr(): Promise<void> {
    if (this.showcase) this.showcase.group.visible = false;
    this.syncGunsmith(false);
    this.district.group.visible = false;
    this.lighting.sky.visible = false;
    setStudioLighting(this.scene, this.lighting, false);
    this.renderer.toneMappingExposure = 0.58;
    this.scene.fog = null;
    this.scene.background = null;
    this.renderer.setClearColor(0x000000, 0);
    if (this.shadowCatcher) {
      this.shadowCatcher.visible = true;
      this.shadowCatcher.position.set(0, 0.012, -2.6);
      this.shadowCatcher.scale.setScalar(0.22);
    }
    if (this.tagger) this.tagger.root.visible = true;

    const gyroOk = await requestGyroPermission();
    this.gyroOn = gyroOk;
    if (gyroOk) {
      this.stopGyro?.();
      this.stopGyro = listenGyro(this.gyro);
    }
    await this.openCamera(this.cameraFacing);
  }

  private async openCamera(facing: "environment" | "user"): Promise<void> {
    if (this.cameraSession) {
      stopCamera(this.cameraSession);
      this.cameraSession = null;
    }
    const session = facing === "environment" ? await startEnvironmentCamera(this.video) : await startCamera(this.video, facing);
    this.cameraSession = session;
    this.cameraFacing = facing;
    this.cameraLive = Boolean(session.stream);
    this.arLive = this.cameraLive && this.gyro.active;
    this.arFallback = false;
    this.practicePreview = this.practicePreview && !this.cameraLive;
    this.cameraBlocked = this.mode === "ar" && !this.cameraLive && !this.practicePreview;
    this.video.style.opacity = this.cameraLive ? "1" : "0";
    if (this.cameraLive && this.gyroOn) {
      this.cameraStatus = facing === "user" ? "WEBCAM · GYRO ON" : "LIVE CAM · GYRO ON";
    } else if (this.cameraLive) {
      this.cameraStatus = facing === "user" ? "WEBCAM · DRAG AIM" : "LIVE CAM · DRAG AIM";
    } else if (this.practicePreview) {
      this.cameraStatus = "CAMERA-OFF PRACTICE PREVIEW";
    } else {
      this.cameraStatus = `CAMERA REQUIRED · ${session.error ?? "camera unavailable"}`;
    }
  }

  async retryCamera(): Promise<void> {
    this.showToast("Retrying camera…");
    this.practicePreview = false;
    this.cameraBlocked = this.mode === "ar";
    this.cameraStatus = "REQUESTING CAMERA";
    this.emitHud(true);
    await this.openCamera(this.cameraFacing);
    if (this.cameraLive) {
      this.cameraBlocked = false;
      this.showToast("Camera live");
    } else {
      this.cameraBlocked = this.mode === "ar";
      this.practicePreview = false;
      this.showToast("Camera still blocked · permission gate reopened");
    }
    this.emitHud(true);
  }

  async toggleCameraFacing(): Promise<void> {
    if (!this.cameraLive) {
      this.showToast("Flip cam needs a live camera · tap Retry cam");
      this.emitHud(true);
      return;
    }
    const next = this.cameraFacing === "environment" ? "user" : "environment";
    await this.openCamera(next);
    this.showToast(next === "user" ? "Front camera" : "Rear camera");
    this.emitHud(true);
  }

  recenterGyro(): void {
    if (!this.gyro.active) {
      this.showToast("Gyro unavailable · drag to aim");
      this.emitHud(true);
      return;
    }
    const g = gyroToYawPitch(this.gyro);
    this.gyroZero = { yaw: g.yaw, pitch: g.pitch };
    this.showToast("Gyro recentered");
    this.emitHud(true);
  }

  private disableAr(): void {
    this.arLive = false;
    this.arFallback = false;
    this.cameraLive = false;
    this.cameraBlocked = false;
    this.video.style.opacity = "0";
    this.cameraStatus = this.mode === "ar" ? this.cameraStatus : "REGULAR MODE";
    this.district.group.visible = this.mode !== "ar";
    if (this.shadowCatcher) this.shadowCatcher.visible = false;
    this.lighting.sky.visible = true;
    setStudioLighting(this.scene, this.lighting, false);
    this.renderer.toneMappingExposure = 0.62;
    this.scene.fog = new THREE.FogExp2(0xd7c4a6, 0.012);
    this.scene.background = new THREE.Color(0x8eb4d0);
    if (this.cameraSession) {
      stopCamera(this.cameraSession);
      this.cameraSession = null;
    }
  }

  private bindInput(): void {
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.canvas.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
    window.addEventListener("mousemove", this.onMouseMove);
    document.addEventListener("pointerlockchange", this.onPointerLock);
    this.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
  }

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    this.keys.add(event.code);
    if (event.code === "Digit1") this.switchSlot("primary");
    if (event.code === "Digit2") this.switchSlot("secondary");
    if (event.code === "Digit3" || event.code === "Digit4") this.switchSlot("sidearm");
    if (event.code === "KeyX") this.swapSidearm();
    if (event.code === "KeyR") this.reload();
    if (event.code === "KeyG") this.throwSmoke();
    if (event.code === "KeyQ") this.deployRecon();
    if (event.code === "KeyF") this.throwEmp();
    if (event.code === "KeyE") this.interact();
    if (event.code === "Space") {
      event.preventDefault();
      this.setFire(true);
    }
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
    if (event.code === "Space") this.setFire(false);
  };

  private onMouseDown = (event: MouseEvent): void => {
    if (!this.playing) return;
    if (event.button === 2) this.ads = true;
    if (event.button === 0) this.setFire(true);
    if (!this.pointerLocked && window.matchMedia("(pointer:fine)").matches) {
      void this.canvas.requestPointerLock?.();
    }
  };

  private onMouseUp = (event: MouseEvent): void => {
    if (event.button === 2) this.ads = false;
    if (event.button === 0) this.setFire(false);
  };

  private onMouseMove = (event: MouseEvent): void => {
    if (!this.playing || (this.arLive && this.gyro.active)) return;
    if (this.pointerLocked || event.buttons === 1) {
      this.lookDelta.x += event.movementX;
      this.lookDelta.y += event.movementY;
    }
  };

  private onPointerLock = (): void => {
    this.pointerLocked = document.pointerLockElement === this.canvas;
  };

  private loop(): void {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, this.clock.getDelta());
    this.titleTime += dt;
    if (this.playing) {
      this.updatePlay(dt);
    } else {
      this.updateTitle(dt);
    }
    this.updateFx(dt);
    this.renderer.render(this.scene, this.camera);
    this.emitHud();
  }

  private updateTitle(dt: number): void {
    if (this.tagger) this.tagger.root.visible = false;
    this.lighting.sky.visible = false;
    this.scene.background = new THREE.Color(this.screen === "loadout" ? 0x10141a : 0x0c1016);
    if (this.screen === "loadout") {
      setStudioLighting(this.scene, this.lighting, true);
      this.renderer.toneMappingExposure = 1.08;
      this.frameGunsmith();
      followShadow(this.lighting.sun, 0, 0);
      return;
    }
    setStudioLighting(this.scene, this.lighting, true);
    const t = this.titleTime * 0.35;
    this.camera.position.set(2.15 + Math.sin(t) * 0.28, 1.18 + Math.sin(t * 0.6) * 0.04, 2.85 + Math.cos(t) * 0.14);
    this.camera.lookAt(0.42, 0.92, 0);
    this.camera.fov = 42;
    this.camera.updateProjectionMatrix();
    if (this.showcase) {
      this.showcase.group.visible = this.screen === "store" || this.screen === "about" || this.screen === "privacy";
      this.showcase.update(dt);
      this.showcase.operator.root.rotation.y = 0.28 + Math.sin(this.titleTime * 0.25) * 0.08;
    }
    followShadow(this.lighting.sun, 0, 0);
    followSky(this.lighting.sky, this.lighting.sun);
  }

  private updatePlay(dt: number): void {
    if (this.cameraBlocked) {
      if (this.tagger) this.tagger.root.visible = false;
      this.placeCamera();
      return;
    }
    this.matchTime += dt;
    if (this.tagger) this.tagger.root.visible = true;
    this.applyLook(dt);
    this.applyMove(dt);
    this.updateWeapon(dt);
    this.updateFighters(dt);
    this.updateDrones(dt);
    this.updateNodes(dt);
    this.updateWarden(dt);
    this.updateWaves(dt);
    this.updateCoverRegen(dt);
    this.updateCampaign();
    this.tickSupplyDrop(dt);
    this.updateVictory(dt);
    this.placeCamera();
    followShadow(this.lighting.sun, this.px, this.pz);
    followSky(this.lighting.sky, this.lighting.sun);
    this.audio.update(dt, this.health + this.shield < 35, this.drones.some((d) => d.alive));
    this.hitMarker = Math.max(0, this.hitMarker - dt);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.radioCd = Math.max(0, this.radioCd - dt);
    this.empStun = Math.max(0, this.empStun - dt);
    this.empFx = Math.max(0, this.empFx - dt);
    this.smokeFx = this.smokes.length > 0;
    this.damageDirs = this.damageDirs.slice(-4);
    if (this.health <= 0 && !this.taggedOut) {
      this.taggedOut = true;
      this.deaths += 1;
      this.respawnIn = 2.2;
      this.audio.tagged();
      const defeat = beatLine("defeat", this.storyChapter);
      this.pushRadio(`${defeat.speaker} · ${defeat.line}`);
      window.setTimeout(() => this.respawnPlayer(), 2200);
    }
  }

  private applyLook(dt: number): void {
    if ((this.mode === "ar" || this.arLive) && this.gyro.active) {
      const g = gyroToYawPitch(this.gyro);
      this.yaw = g.yaw - this.gyroZero.yaw;
      this.pitch = Math.max(-1.2, Math.min(1.2, g.pitch - this.gyroZero.pitch));
    } else {
      const sens = this.ads ? 0.0015 : 0.0024;
      this.yaw -= this.lookDelta.x * sens;
      this.pitch -= this.lookDelta.y * sens;
      this.pitch = Math.max(-1.2, Math.min(1.2, this.pitch));
    }
    this.lookDelta.x = 0;
    this.lookDelta.y = 0;
    void dt;
  }

  private applyMove(dt: number): void {
    if (this.taggedOut) return;
    let ix = this.moveStick.x;
    let iz = this.moveStick.y;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) iz -= 1;
    if (this.keys.has("KeyS") || this.keys.has("ArrowDown")) iz += 1;
    if (this.keys.has("KeyA") || this.keys.has("ArrowLeft")) ix -= 1;
    if (this.keys.has("KeyD") || this.keys.has("ArrowRight")) ix += 1;
    const sprint = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight") ? 1.45 : 1;
    const speed = (this.ads ? 2.4 : 4.6) * sprint;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wishX = (ix * cos + iz * sin) * speed;
    const wishZ = (-ix * sin + iz * cos) * speed;
    this.vx = THREE.MathUtils.damp(this.vx, wishX, 10, dt);
    this.vz = THREE.MathUtils.damp(this.vz, wishZ, 10, dt);
    const colliders = this.mode === "ar" ? [] : this.district.colliders;
    const next = resolveCollision(this.px + this.vx * dt, this.pz + this.vz * dt, 0.38, colliders);
    this.px = next.x;
    this.pz = next.z;
    this.inCover = this.mode === "ar" ? false : pointInCover(this.px, this.pz, this.district.colliders);
    const crate = this.crates.find((item) => !item.taken && Math.hypot(item.x - this.px, item.z - this.pz) < 2);
    this.prompt = crate ? "Supply crate nearby — press E" : this.inCover ? "In cover — shield regenerating" : "";
  }

  private placeCamera(): void {
    const practice = this.practicePreview && this.mode === "ar";
    const bob = practice ? 0 : Math.sin(this.titleTime * 9) * Math.min(0.04, Math.hypot(this.vx, this.vz) * 0.01);
    this.camera.position.set(this.px, (practice ? PRACTICE_EYE : PLAYER_HEIGHT) + bob, this.pz);
    const shakeX = (Math.random() - 0.5) * this.shake * 0.08;
    const shakeY = (Math.random() - 0.5) * this.shake * 0.08;
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw + shakeX;
    this.camera.rotation.x = this.pitch + this.recoil + shakeY;
    const weapon = resolvedWeapon(this.loadout);
    const baseFov = practice ? PRACTICE_FOV : 72;
    const targetFov = this.ads ? baseFov / weapon.adsZoom : baseFov;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 10, 0.016);
    this.camera.updateProjectionMatrix();
    if (this.tagger) {
      const adsX = this.ads ? 0.0 : 0.22;
      const adsY = this.ads ? -0.16 : -0.22;
      this.tagger.root.position.x = THREE.MathUtils.damp(this.tagger.root.position.x, adsX, 12, 0.016);
      this.tagger.root.position.y = THREE.MathUtils.damp(this.tagger.root.position.y, adsY, 12, 0.016);
      this.tagger.root.rotation.x = this.recoil * 1.4;
      this.tagger.root.rotation.y = this.tagger.root.userData.forward === "z+" ? Math.PI : 0;
    }
  }

  private updateWeapon(dt: number): void {
    const weapon = resolvedWeapon(this.loadout);
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.heat = Math.max(0, this.heat - weapon.coolRate * dt);
    this.recoil = THREE.MathUtils.damp(this.recoil, 0, 8, dt);
    if (this.reloading > 0) {
      this.reloading -= dt;
      if (this.reloading <= 0) {
        const need = weapon.magSize - this.mag;
        const take = Math.min(need, this.reserve);
        this.mag += take;
        this.reserve -= take;
      }
    }
    if (this.mag <= Math.max(1, Math.ceil(weapon.magSize * 0.25)) && !this.lowAmmoCalled) {
      this.lowAmmoCalled = true;
      const low = beatLine("lowAmmo", this.storyChapter);
      this.pushRadio(`${low.speaker} · ${low.line}`);
    }
    if (this.storyChapter >= 4 && !this.hijackCalled && this.matchTime > 8) {
      this.hijackCalled = true;
      const hijack = beatLine("hijack", this.storyChapter);
      this.pushRadio(`${hijack.speaker} · ${hijack.line}`);
    }
    if (this.fireHeld) this.tryFire();
    if (this.tagger) {
      const heatMat = this.tagger.heatBar.material as THREE.MeshBasicMaterial;
      heatMat.color.set(this.heat > 80 ? 0xd94b2b : 0x7dcea0);
      this.tagger.heatBar.scale.x = 0.3 + this.heat / 100;
      const flashMat = this.tagger.flash.material as THREE.MeshBasicMaterial;
      flashMat.opacity = Math.max(0, flashMat.opacity - dt * 8);
    }
  }

  private tryFire(): void {
    if (!this.playing || this.taggedOut || this.reloading > 0) return;
    const weapon = resolvedWeapon(this.loadout);
    if (this.fireCd > 0 || this.mag <= 0 || this.heat >= 100) {
      if (this.mag <= 0) this.reload();
      return;
    }
    this.fireCd = weapon.fireInterval;
    this.mag -= 1;
    this.heat = Math.min(100, this.heat + weapon.heatPerShot);
    this.recoil += weapon.recoil * (this.ads ? 0.55 : 1);
    this.shake = Math.min(0.35, this.shake + 0.08);
    this.audio.pulseShot();
    haptic("fire");
    if (this.tagger) {
      (this.tagger.flash.material as THREE.MeshBasicMaterial).opacity = 0.95;
    }
    const pellets = Math.max(1, weapon.pellets);
    for (let pellet = 0; pellet < pellets; pellet += 1) {
      const spread = weapon.spread * (this.ads ? 0.35 : 1);
      const dir = new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.5) * spread, -1)
        .applyQuaternion(this.camera.quaternion)
        .normalize();
      this.raycaster.set(this.camera.position, dir);
      this.raycaster.far = weapon.range;
      const hits = this.raycaster.intersectObjects(this.scene.children, true);
      let end = this.camera.position.clone().add(dir.multiplyScalar(weapon.range));
      for (const hit of hits) {
        if (hit.object === this.tagger?.root || this.isTaggerChild(hit.object)) continue;
        if (hit.object.userData.kind === "fighter" || hit.object.userData.kind === "drone" || hit.object.userData.kind === "weak") {
          end = hit.point.clone();
          this.applyHit(hit.object, weapon.damage, hit.point);
          break;
        }
        if (hit.object instanceof THREE.Mesh && hit.object.visible && hit.distance > 0.6) {
          const fighter = this.fighters.find((f) => this.belongsTo(hit.object, f.view.root));
          if (fighter && !fighter.tagged) {
            end = hit.point.clone();
            this.damageFighter(fighter, weapon.damage);
            break;
          }
          const drone = this.drones.find((d) => d.alive && (d.view.root === hit.object.parent || d.hit === hit.object));
          if (drone) {
            end = hit.point.clone();
            this.damageDrone(drone, weapon.damage);
            break;
          }
          if (this.warden?.alive && this.belongsTo(hit.object, this.warden.root)) {
            end = hit.point.clone();
            this.damageWarden(weapon.damage, hit.point);
            break;
          }
          end = hit.point.clone();
          this.burst(hit.point.x, hit.point.y, hit.point.z, 0xcfc6b8, 6);
          this.audio.impactDust();
          break;
        }
      }
      this.spawnTracer(
        this.camera.position.clone().add(new THREE.Vector3(0.15, -0.1, 0).applyQuaternion(this.camera.quaternion)),
        end,
        weapon.id === "longbow" ? 0xb9e7ff : weapon.id === "kestrel" ? 0xffc48a : 0xffd7a1,
      );
    }
    if (weapon.fireMode === "semi" || weapon.fireMode === "bolt" || weapon.fireMode === "pump") this.fireHeld = false;
  }

  private isTaggerChild(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur === this.tagger?.root) return true;
      cur = cur.parent;
    }
    return false;
  }

  private belongsTo(obj: THREE.Object3D, root: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (cur === root) return true;
      cur = cur.parent;
    }
    return false;
  }

  private applyHit(obj: THREE.Object3D, damage: number, point: THREE.Vector3): void {
    if (obj.userData.kind === "fighter") {
      const fighter = this.fighters.find((f) => f.id === obj.userData.id);
      if (fighter) this.damageFighter(fighter, damage);
    } else if (obj.userData.kind === "drone") {
      const drone = this.drones.find((d) => d.id === obj.userData.id);
      if (drone) this.damageDrone(drone, damage);
    } else if (obj.userData.kind === "weak") {
      this.damageWarden(damage * 2.1, point);
    }
  }

  private damageFighter(fighter: Fighter, damage: number): void {
    if (fighter.tagged || fighter.team === this.localTeam) return;
    if (fighter.human && fighter.playerId) {
      this.hitMarker = 0.12;
      this.audio.hitMarker();
      this.burst(fighter.x, 1.3, fighter.z, 0xffe0a8, 8);
      this.onRemoteHit?.(fighter.playerId, damage);
      return;
    }
    let left = damage;
    if (fighter.shield > 0) {
      const used = Math.min(fighter.shield, left);
      fighter.shield -= used;
      left -= used;
    }
    fighter.hp -= left;
    this.hitMarker = 0.12;
    this.audio.hitMarker();
    this.burst(fighter.x, 1.3, fighter.z, 0xffe0a8, 8);
    if (fighter.hp <= 0) {
      fighter.tagged = true;
      fighter.respawn = 9;
      fighter.view.root.visible = false;
      fighter.hit.visible = false;
      this.allyScore += 1;
      this.kills += 1;
      noteTag();
      this.grantPassXp(25);
      this.pushRadio(`MASON · ${fighter.name} tagged out.`);
    }
  }

  private damageDrone(drone: DroneUnit, damage: number): void {
    if (!drone.alive) return;
    drone.hp -= damage;
    this.hitMarker = 0.12;
    this.audio.hitMarker();
    this.burst(drone.x, drone.y, drone.z, 0xffcc88, 10);
    if (drone.hp <= 0) {
      drone.alive = false;
      drone.view.root.visible = false;
      drone.hit.visible = false;
      this.allyScore += 1;
      this.kills += 1;
      this.grantPassXp(25);
      this.burst(drone.x, drone.y, drone.z, 0x888888, 16);
    }
  }

  private damageWarden(damage: number, point: THREE.Vector3): void {
    if (!this.warden?.alive) return;
    this.warden.hp -= damage;
    this.hitMarker = 0.12;
    this.audio.hitMarker();
    this.burst(point.x, point.y, point.z, 0xffe0a8, 12);
    if (this.warden.hp <= 0) {
      this.warden.alive = false;
      this.warden.root.visible = false;
      this.pushRadio("JUNE · Central relay guard is down. Mesh restoring.");
      this.audio.nodeChime();
    }
  }

  private updateFighters(dt: number): void {
    const occupied = new Set(this.fighters.filter((f) => f.mind.coverId).map((f) => f.mind.coverId as string));
    for (const fighter of this.fighters) {
      if (fighter.human) {
        fighter.x += (fighter.remoteX - fighter.x) * Math.min(1, dt * 8);
        fighter.z += (fighter.remoteZ - fighter.z) * Math.min(1, dt * 8);
        fighter.yaw = fighter.remoteYaw;
        fighter.view.root.position.set(fighter.x, 0, fighter.z);
        fighter.view.root.rotation.y = fighter.yaw;
        fighter.hit.position.set(fighter.x, 1.2, fighter.z);
        fighter.view.root.visible = !fighter.tagged;
        fighter.hit.visible = !fighter.tagged;
        fighter.view.tick?.(dt);
        fighter.view.play?.(fighter.tagged ? "Idle_Gun_Pointing" : "Run");
        continue;
      }
      if (fighter.tagged) {
        fighter.respawn -= dt;
        if (fighter.respawn <= 0 && this.mode !== "ar") {
          fighter.tagged = false;
          fighter.hp = 100;
          fighter.shield = 30;
          fighter.view.root.visible = true;
          fighter.hit.visible = true;
          const spawn = fighter.team === "ally" ? { x: this.px + 2, z: this.pz + 2 } : { x: -8, z: 4 };
          fighter.x = spawn.x;
          fighter.z = spawn.z;
        }
        continue;
      }
      const threat = this.nearestThreat(fighter);
      const sees = threat ? this.hasLos(fighter.x, 1.4, fighter.z, threat.x, threat.y, threat.z) : false;
      fighter.mind = nextMind(fighter.mind, dt, sees, fighter.hp < 70, fighter.team);
      let tx = fighter.x;
      let tz = fighter.z;
      if (this.mode !== "ar" && (fighter.mind.state === "cover" || fighter.mind.state === "reposition")) {
        if (!fighter.mind.coverId && threat) {
          const cover = pickCover(this.district.coverPoints, fighter.x, fighter.z, threat.x, threat.z, occupied);
          if (cover) {
            fighter.mind.coverId = cover.id;
            occupied.add(cover.id);
          }
        }
        const cover = this.district.coverPoints.find((c) => c.id === fighter.mind.coverId);
        if (cover) {
          tx = cover.x;
          tz = cover.z;
        }
      } else if (fighter.mind.state === "peek") {
        const cover = this.district.coverPoints.find((c) => c.id === fighter.mind.coverId);
        if (cover) {
          tx = cover.peekX;
          tz = cover.peekZ;
        }
      } else if (fighter.mind.state === "flank" && threat) {
        const cover = flankCover(this.district.coverPoints, threat.x, threat.z, fighter.x, fighter.z, occupied);
        if (cover) {
          fighter.mind.coverId = cover.id;
          tx = cover.x;
          tz = cover.z;
        }
      } else if (fighter.mind.state === "push") {
        const node = this.priorityNode(fighter.team);
        if (node) {
          tx = node.state.x + (fighter.team === "ally" ? 1.5 : -1.5);
          tz = node.state.z;
        }
      } else if (fighter.mind.state === "engage" && threat) {
        tx = fighter.x;
        tz = fighter.z;
      }
      if (this.mode === "ar") {
        const anchor = this.arStreetAnchor(fighter.team, fighter.name, fighter.x, fighter.z);
        tx = anchor.x;
        tz = anchor.z;
      }
      if (fighter.team === this.localTeam) {
        const leash = Math.hypot(fighter.x - this.px, fighter.z - this.pz);
        if (leash > 22) {
          tx = this.px + 2;
          tz = this.pz + 2;
        }
      }
      const dx = tx - fighter.x;
      const dz = tz - fighter.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.15) {
        const step = Math.min(dist, 3.3 * dt);
        const next = resolveCollision(
          fighter.x + (dx / dist) * step,
          fighter.z + (dz / dist) * step,
          0.35,
          this.mode === "ar" ? [] : this.district.colliders,
        );
        fighter.x = next.x;
        fighter.z = next.z;
        fighter.yaw = Math.atan2(dx, dz);
      }
      fighter.view.root.position.set(fighter.x, 0, fighter.z);
      fighter.view.root.rotation.y = fighter.yaw;
      fighter.hit.position.set(fighter.x, 1.2, fighter.z);
      fighter.view.tick?.(dt);
      fighter.view.play?.(dist > 0.15 ? (sees ? "Run_Shoot" : "Run") : "Idle_Gun_Pointing");
      this.groundActor(fighter.view.root);
      fighter.fireCd -= dt;
      if (threat && sees && fighter.fireCd <= 0 && fighter.mind.telegraph <= 0 && this.empStun <= 0) {
        this.npcFire(fighter, threat);
        fighter.fireCd = fighter.team === "ally" ? 0.28 : 0.34;
      } else if (threat && sees && fighter.mind.telegraph > 0 && fighter.team === "rival") {
        fighter.view.gun.rotation.x = -0.2;
        this.spawnLaser(fighter.x, 1.35, fighter.z, this.px, PLAYER_HEIGHT, this.pz);
      }
      if (fighter.team === "ally" && threat && this.radioCd <= 0 && sees) {
        const bearing = clockFace(threat.x - this.px, threat.z - this.pz, this.yaw);
        this.pushRadio(
          threat.kind === "drone"
            ? `MASON · ${calloutFor("drone", bearing)}`
            : `MASON · ${calloutFor("contact", `${bearing} near the crosswalk`)}`,
        );
        this.radioCd = 6;
      }
    }
  }

  private nearestThreat(fighter: Fighter): { x: number; y: number; z: number; kind: "player" | "fighter" | "drone" } | null {
    let best: { x: number; y: number; z: number; kind: "player" | "fighter" | "drone"; d: number } | null = null;
    if (fighter.team !== this.localTeam && !this.taggedOut) {
      best = { x: this.px, y: PLAYER_HEIGHT, z: this.pz, kind: "player", d: Math.hypot(this.px - fighter.x, this.pz - fighter.z) };
    }
    for (const other of this.fighters) {
      if (other.team === fighter.team || other.tagged) continue;
      const d = Math.hypot(other.x - fighter.x, other.z - fighter.z);
      if (!best || d < best.d) best = { x: other.x, y: 1.3, z: other.z, kind: "fighter", d };
    }
    if (fighter.team === this.localTeam) {
      for (const drone of this.drones) {
        if (!drone.alive) continue;
        const d = Math.hypot(drone.x - fighter.x, drone.z - fighter.z);
        if (!best || d < best.d) best = { x: drone.x, y: drone.y, z: drone.z, kind: "drone", d };
      }
    }
    return best;
  }

  private npcFire(
    fighter: Fighter,
    threat: { x: number; y: number; z: number; kind: "player" | "fighter" | "drone" },
  ): void {
    const from = new THREE.Vector3(fighter.x, 1.35, fighter.z);
    const to = new THREE.Vector3(threat.x, threat.y, threat.z);
    this.spawnTracer(from, to, fighter.team === "ally" ? 0xb7e0c2 : 0xffc48a);
    this.audio.distantThump();
    if (threat.kind === "player") {
      const blocked = !this.hasLos(fighter.x, 1.35, fighter.z, this.px, PLAYER_HEIGHT, this.pz) || this.inSmoke(this.px, this.pz);
      if (!blocked && !this.taggedOut) {
        this.hurtPlayer(8 + Math.random() * 5, fighter.x, fighter.z);
        if (this.radioCd <= 0) {
          this.pushRadio(`MASON · ${calloutFor("fire", "")}`);
          this.radioCd = 4;
        }
      }
    } else if (threat.kind === "fighter") {
      const rival = this.fighters.find((f) => f.team === "rival" && !f.tagged && Math.hypot(f.x - threat.x, f.z - threat.z) < 0.2);
      if (rival) this.damageFighter(rival, 10);
    } else {
      const drone = this.drones.find((d) => d.alive && Math.hypot(d.x - threat.x, d.z - threat.z) < 0.4);
      if (drone) this.damageDrone(drone, 9);
    }
  }

  private updateDrones(dt: number): void {
    for (const drone of this.drones) {
      if (!drone.alive) continue;
      const t = this.titleTime;
      drone.x += Math.sin(t * 0.6 + drone.z) * dt * 1.4;
      drone.z += Math.cos(t * 0.5 + drone.x) * dt * 1.2;
      drone.y = (this.reconDeployed ? 2.05 : this.mode === "ar" ? 2.45 : 3.2) + Math.sin(t * 1.4 + drone.x) * 0.08;
      drone.view.root.position.set(drone.x, drone.y, drone.z);
      drone.view.root.lookAt(this.px, drone.y, this.pz);
      drone.hit.position.set(drone.x, drone.y, drone.z);
      for (const rotor of drone.view.rotors) {
        rotor.rotation.y += dt * 28;
      }
      drone.fireCd -= dt;
      if (drone.fireCd < 0.45 && drone.fireCd > 0 && this.playing) {
        this.spawnLaser(drone.x, drone.y, drone.z, this.px, PLAYER_HEIGHT, this.pz);
      }
      if (drone.fireCd <= 0 && this.empStun <= 0 && this.playing) {
        drone.fireCd = drone.assault ? 1.1 : 1.6;
        const from = new THREE.Vector3(drone.x, drone.y, drone.z);
        const to = new THREE.Vector3(this.px, PLAYER_HEIGHT, this.pz);
        this.spawnTracer(from, to, 0xffd0a0);
        if (this.hasLos(drone.x, drone.y, drone.z, this.px, PLAYER_HEIGHT, this.pz) && !this.inSmoke(this.px, this.pz)) {
          this.hurtPlayer(drone.assault ? 9 : 6, drone.x, drone.z);
        }
      }
    }
  }

  private updateNodes(dt: number): void {
    for (const node of this.nodes) {
      if (!node.view.root.visible) continue;
      const allies =
        (Math.hypot(this.px - node.state.x, this.pz - node.state.z) < 5.5 ? 1 : 0) +
        this.fighters.filter((f) => f.team === "ally" && !f.tagged && Math.hypot(f.x - node.state.x, f.z - node.state.z) < 5.5).length;
      const rivals = this.fighters.filter(
        (f) => f.team === "rival" && !f.tagged && Math.hypot(f.x - node.state.x, f.z - node.state.z) < 5.5,
      ).length;
      node.state.contested = allies > 0 && rivals > 0;
      if (node.state.contested && this.radioCd <= 0) {
        this.pushRadio(`JUNE · ${calloutFor("node", node.state.label)}`);
        this.radioCd = 5;
      }
      if (allies > 0 && rivals === 0) {
        node.state.progress = Math.min(1, node.state.progress + dt * 0.22 * allies);
        if (node.state.progress >= 1 && node.state.owner !== "ally") {
          node.state.owner = "ally";
          this.audio.nodeChime();
          this.pushRadio(`JUNE · ${node.state.label} recalibrated.`);
        }
      } else if (rivals > 0 && allies === 0) {
        node.state.progress = Math.max(0, node.state.progress - dt * 0.18 * rivals);
        if (node.state.progress <= 0) node.state.owner = "rival";
      }
      const ringMat = node.view.ring.material as THREE.MeshBasicMaterial;
      ringMat.color.set(node.state.owner === "ally" ? 0x7dcea0 : node.state.owner === "rival" ? 0xc46a2d : 0xd9a441);
      ringMat.opacity = 0.35 + node.state.progress * 0.4;
      node.view.ring.scale.setScalar(0.7 + node.state.progress * 0.5);
    }
    this.allyScore = this.nodes.filter((n) => n.state.owner === "ally").length * 10 + this.allyScore % 10;
  }

  private updateWarden(dt: number): void {
    if (!this.warden?.alive) return;
    const hoverZ = this.mode === "ar" ? -8.2 : 0;
    this.warden.root.position.set(0, 0, hoverZ);
    this.warden.root.lookAt(this.px, 0, this.pz);
    this.warden.view.tick?.(dt);
    this.warden.view.play?.("Idle_Gun_Pointing");
    this.warden.fireCd -= dt;
    if (this.warden.fireCd <= 0) {
      this.warden.fireCd = this.warden.hp < 200 ? 0.7 : 1.2;
      const from = this.warden.root.position.clone().add(new THREE.Vector3(0, 1.45, 0));
      const to = new THREE.Vector3(this.px, PLAYER_HEIGHT, this.pz);
      this.spawnTracer(from, to, 0xffb070);
      if (!this.inCover) this.hurtPlayer(11, from.x, from.z);
    }
  }

  private updateWaves(dt: number): void {
    if (this.mode !== "holdout") return;
    const remaining = this.fighters.filter((f) => f.team === "rival" && !f.tagged).length + this.drones.filter((d) => d.alive).length;
    if (this.wave === 0) this.beginWave(1);
    if (remaining === 0 && !this.warden) {
      this.waveTimer += dt;
      if (this.waveTimer > 2) {
        this.waveTimer = 0;
        if (this.wave < 3) this.beginWave(this.wave + 1);
        else this.spawnWarden();
      }
    }
  }

  private beginWave(wave: number): void {
    this.wave = wave;
    this.spawnSquads(1 + wave, 0);
    this.pushRadio(`MASON · Wave ${wave}: rival operators pushing the plaza.`);
  }

  private updateCoverRegen(dt: number): void {
    if (this.inCover && !this.taggedOut) {
      this.shield = Math.min(80, this.shield + dt * 12);
    }
  }

  private updateCampaign(): void {
    if (this.mode !== "campaign") return;
    const nodeA = this.nodes.find((n) => n.state.id === "A");
    const dronesLeft = this.drones.filter((d) => d.alive).length;
    if (this.chapter === 1 && nodeA?.state.owner === "ally" && dronesLeft === 0) {
      this.chapter = 2;
      this.pushRadio("JUNE · First block clear. Move onto the district grid.");
      this.spawnSquads(2, 1);
    }
    const owned = this.nodes.filter((n) => n.state.owner === "ally").length;
    if (this.chapter === 2 && owned >= 3) {
      this.chapter = 3;
      this.spawnWarden();
    }
  }

  private hurtPlayer(amount: number, fromX: number, fromZ: number): void {
    let left = amount;
    if (this.shield > 0) {
      const used = Math.min(this.shield, left);
      this.shield -= used;
      left -= used;
    }
    this.health = Math.max(0, this.health - left);
    haptic("hit");
    this.shake = Math.min(0.5, this.shake + 0.18);
    const ang = Math.atan2(fromX - this.px, fromZ - this.pz) - this.yaw;
    this.damageDirs.push(ang);
  }

  private respawnPlayer(): void {
    this.health = 100;
    this.shield = 40;
    this.taggedOut = false;
    this.respawnIn = 0;
    this.px = this.mode === "ar" ? 0 : this.district.spawn.x;
    this.pz = this.mode === "ar" ? 0 : this.district.spawn.z;
  }

  private hasLos(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
    if (this.inSmoke((ax + bx) / 2, (az + bz) / 2)) return false;
    if (this.mode === "ar") return true;
    return !segmentHitsCover(ax, ay, az, bx, by, bz, this.district.colliders);
  }

  private inSmoke(x: number, z: number): boolean {
    return this.smokes.some((cloud) => Math.hypot(cloud.x - x, cloud.z - z) < 3.6);
  }

  private priorityNode(team: Team): NodeUnit | undefined {
    return this.nodes.find((n) => n.state.owner !== team) ?? this.nodes[0];
  }

  private spawnLaser(ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(ax, ay, az),
      new THREE.Vector3(bx, by, bz),
    ]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xff3b2a, transparent: true, opacity: 0.7 }));
    this.scene.add(line);
    this.lasers.push(line);
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, color: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    this.scene.add(line);
    this.tracers.push({ line, life: 0.08 });
  }

  private burst(x: number, y: number, z: number, color: number, count: number): void {
    for (let i = 0; i < count; i += 1) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, 6, 6),
        new THREE.MeshBasicMaterial({ color }),
      );
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * 3,
        vy: Math.random() * 2.4,
        vz: (Math.random() - 0.5) * 3,
        life: 0.35 + Math.random() * 0.25,
      });
    }
  }

  private updateFx(dt: number): void {
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.vy -= 6 * dt;
      particle.mesh.position.x += particle.vx * dt;
      particle.mesh.position.y += particle.vy * dt;
      particle.mesh.position.z += particle.vz * dt;
    }
    this.particles = this.particles.filter((particle) => {
      if (particle.life > 0) return true;
      this.scene.remove(particle.mesh);
      return false;
    });
    for (const laser of this.lasers) {
      this.scene.remove(laser);
    }
    this.lasers = [];
    for (const tracer of this.tracers) {
      tracer.life -= dt;
      (tracer.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, tracer.life * 10);
    }
    this.tracers = this.tracers.filter((tracer) => {
      if (tracer.life > 0) return true;
      this.scene.remove(tracer.line);
      return false;
    });
    for (const cloud of this.smokes) {
      cloud.life -= dt;
      const fade = Math.max(0, cloud.life / 8);
      for (const puff of cloud.puffs) {
        puff.mesh.position.x += puff.vx * dt;
        puff.mesh.position.y += puff.vy * dt;
        puff.mesh.position.z += puff.vz * dt;
        puff.mesh.scale.setScalar(1 + (8 - cloud.life) * 0.08);
        (puff.mesh.material as THREE.MeshStandardMaterial).opacity = 0.28 * fade;
      }
    }
    this.smokes = this.smokes.filter((cloud) => {
      if (cloud.life > 0) return true;
      this.scene.remove(cloud.group);
      return false;
    });
  }

  private pushRadio(line: string): void {
    this.audio.radioSquelch();
    this.radio = [...this.radio.slice(-5), line];
  }

  private refreshShowcase(): void {
    if (!this.showcase) return;
    this.scene.remove(this.showcase.group);
    this.showcase = createShowcase(this.assets, this.mats);
    this.showcase.group.visible = this.screen === "store" || this.screen === "about" || this.screen === "privacy";
    this.scene.add(this.showcase.group);
  }

  private syncGunsmith(open: boolean): void {
    if (this.gunsmithTagger) {
      this.scene.remove(this.gunsmithTagger.root);
      this.gunsmithTagger = null;
    }
    if (this.gunsmithStage) {
      this.scene.remove(this.gunsmithStage);
      this.gunsmithStage = null;
    }
    if (!open) return;
    if (this.showcase) this.showcase.group.visible = false;
    this.isolateGunsmithStudio();
    this.gunsmithTagger = this.assets.tagger(this.loadout.skin, this.loadout.weapon, this.loadout, true);
    const real = this.gunsmithTagger.root.userData.forward === "z+";
    this.gunsmithTagger.root.position.set(-1.35, real ? 0.16 : 0.12, 0);
    this.gunsmithTagger.root.rotation.set(0.06, real ? 1.18 : 1.12, 0.04);
    this.gunsmithTagger.root.scale.setScalar(real ? 1 : 1.15);
    this.scene.add(this.gunsmithTagger.root);
    this.frameGunsmith();
    if (this.gunsmithStage) this.scene.remove(this.gunsmithStage);
    this.gunsmithStage = createGunsmithStage();
    this.scene.add(this.gunsmithStage);
    this.lighting.sky.visible = false;
    this.scene.background = new THREE.Color(0x10151c);
    this.scene.environmentIntensity = 1.05;
    this.renderer.toneMappingExposure = 1.08;
    this.lighting.sun.intensity = 1.15;
    this.lighting.rim.intensity = 1.25;
    this.lighting.fill.intensity = 0.55;
    this.lighting.ambient.intensity = 0.22;
  }

  private isolateGunsmithStudio(): void {
    this.district.group.visible = false;
    this.arProps.visible = false;
    if (this.showcase) this.showcase.group.visible = false;
    if (this.shadowCatcher) this.shadowCatcher.visible = false;
    for (const crate of this.crates) crate.mesh.visible = false;
    for (const node of this.nodes) node.view.root.visible = false;
    for (const child of this.scene.children) {
      if (child.name.startsWith("prop-") || child.name.includes("crate") || child.name.includes("supply")) {
        child.visible = false;
      }
    }
  }

  private refreshLoadedWeapons(): void {
    this.attachTagger();
    if (this.tagger) this.tagger.root.visible = this.playing;
    if (this.screen === "loadout") this.syncGunsmith(true);
    this.refreshShowcase();
    for (const fighter of this.fighters) {
      this.assets.refreshOperatorWeapon(fighter.view.root, "viper");
    }
  }

  private gunsmithSafeNdc(): { left: number; right: number; bottom: number; top: number; cx: number; cy: number } {
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);
    const panel = document.querySelector<HTMLElement>("[data-testid=gunsmith-sheet]");
    const collapsed = Boolean(document.querySelector("[data-testid=loadout-panel].collapsed"));
    const portrait = height > width;
    let leftPx = width * 0.04;
    let rightPx = width * 0.58;
    let topPx = height * 0.06;
    let bottomPx = height * 0.94;
    if (panel && !collapsed) {
      const rect = panel.getBoundingClientRect();
      if (portrait) {
        rightPx = width * 0.96;
        bottomPx = Math.min(height * 0.54, Math.max(height * 0.42, rect.top - 8));
      } else {
        rightPx = Math.min(width * 0.58, Math.max(width * 0.42, rect.left - 8));
      }
    } else if (portrait) {
      rightPx = width * 0.96;
      bottomPx = height * 0.88;
    }
    const left = (leftPx / width) * 2 - 1;
    const right = (rightPx / width) * 2 - 1;
    const top = 1 - (topPx / height) * 2;
    const bottom = 1 - (bottomPx / height) * 2;
    return { left, right, bottom, top, cx: (left + right) / 2, cy: (bottom + top) / 2 };
  }

  private frameGunsmith(): void {
    if (!this.gunsmithTagger) return;
    const root = this.gunsmithTagger.root;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    if (!Number.isFinite(box.min.x) || !Number.isFinite(box.max.x)) return;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const width = Math.max(1, this.renderer.domElement.clientWidth || window.innerWidth);
    const height = Math.max(1, this.renderer.domElement.clientHeight || window.innerHeight);
    this.camera.aspect = width / height;
    this.camera.fov = 32;
    this.camera.near = 0.05;
    this.camera.far = 80;
    this.camera.up.set(0, 1, 0);

    const safe = this.gunsmithSafeNdc();
    const ndcLeft = safe.left;
    const ndcRight = safe.right;
    const ndcBottom = safe.bottom;
    const ndcTop = safe.top;
    const ndcCenterX = safe.cx;
    const ndcCenterY = safe.cy;
    const corners = [
      new THREE.Vector3(box.min.x, box.min.y, box.min.z),
      new THREE.Vector3(box.min.x, box.min.y, box.max.z),
      new THREE.Vector3(box.min.x, box.max.y, box.min.z),
      new THREE.Vector3(box.min.x, box.max.y, box.max.z),
      new THREE.Vector3(box.max.x, box.min.y, box.min.z),
      new THREE.Vector3(box.max.x, box.min.y, box.max.z),
      new THREE.Vector3(box.max.x, box.max.y, box.min.z),
      new THREE.Vector3(box.max.x, box.max.y, box.max.z),
    ];
    const viewDir = new THREE.Vector3(0.58, 0.18, 0.79).normalize();
    let dist = Math.max(1.15, Math.max(size.x, size.y, size.z) * 2.6);
    for (let step = 0; step < 10; step += 1) {
      this.camera.position.copy(center).addScaledVector(viewDir, dist);
      this.camera.lookAt(center);
      this.camera.updateProjectionMatrix();
      this.camera.updateMatrixWorld(true);
      const forward = new THREE.Vector3();
      this.camera.getWorldDirection(forward);
      const right = new THREE.Vector3().crossVectors(forward, this.camera.up).normalize();
      const vFov = THREE.MathUtils.degToRad(this.camera.fov);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * this.camera.aspect);
      const shift = -ndcCenterX * dist * Math.tan(hFov / 2);
      const shiftY = -ndcCenterY * dist * Math.tan(vFov / 2);
      const up = this.camera.up.clone().normalize();
      this.camera.position.addScaledVector(right, shift);
      this.camera.position.addScaledVector(up, shiftY);
      this.camera.lookAt(center.clone().addScaledVector(right, shift).addScaledVector(up, shiftY));
      this.camera.updateMatrixWorld(true);
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const corner of corners) {
        const projected = corner.clone().project(this.camera);
        minX = Math.min(minX, projected.x);
        maxX = Math.max(maxX, projected.x);
        minY = Math.min(minY, projected.y);
        maxY = Math.max(maxY, projected.y);
      }
      if (minX >= ndcLeft && maxX <= ndcRight && minY >= ndcBottom && maxY <= ndcTop) break;
      dist *= 1.14;
    }
  }

  private groundActor(root: THREE.Object3D): void {
    root.updateMatrixWorld(true);
    let footY = Number.POSITIVE_INFINITY;
    root.traverse((obj) => {
      if (!/foot|toe|ankle/i.test(obj.name)) return;
      const pos = new THREE.Vector3();
      obj.getWorldPosition(pos);
      footY = Math.min(footY, pos.y);
    });
    if (Number.isFinite(footY)) {
      root.position.y -= footY;
      return;
    }
    const box = new THREE.Box3();
    root.traverse((obj) => {
      if (obj.name === "contact-shadow" || obj.name === "operator-rifle" || obj.name === "operator-gun") return;
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) box.expandByObject(mesh);
    });
    if (Number.isFinite(box.min.y) && box.min.y > 0.04 && box.min.y < 0.8) {
      root.position.y -= box.min.y;
    }
  }

  private updateVictory(dt: number): void {
    if (this.victory) return;
    if (this.mode === "ar") {
      const rivalsLeft = this.fighters.filter((f) => f.team === "rival" && !f.tagged).length;
      const dronesLeft = this.drones.filter((d) => d.alive).length;
      const bossLeft = Boolean(this.warden?.alive);
      if (rivalsLeft + dronesLeft + (bossLeft ? 1 : 0) > 0) return;
    } else if (this.mode === "skirmish" || this.mode === "campaign") {
      const owned = this.nodes.filter((n) => n.view.root.visible && n.state.owner === "ally").length;
      const total = this.nodes.filter((n) => n.view.root.visible).length;
      if (total === 0 || owned < total) return;
    } else {
      return;
    }
    this.victoryTimer += dt;
    if (this.victoryTimer < 0.6) return;
    this.victory = true;
    if (this.encounter) {
      markEncounterAllied(this.encounter.id);
      const xp = this.encounter.kind === "boss" ? 220 : this.encounter.kind === "supply" ? 40 : 100;
      this.grantPassXp(xp);
    } else {
      this.grantPassXp(80);
    }
    this.audio.nodeChime();
    advanceChapter();
    const victory = beatLine("victory", this.storyChapter);
    this.pushRadio(`${victory.speaker} · ${victory.line}`);
    this.prompt = "Victory — return to the open-world map";
  }

  private grantPassXp(amount: number): void {
    this.passXp = addPassXp(amount).xp;
    this.emitHud(true);
  }

  private showToast(message: string): void {
    this.toast = message;
    this.toastUntil = performance.now() + 2400;
  }

  private emitHud(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastHudAt < 90) {
      return;
    }
    this.lastHudAt = now;
    const snap = this.snapshot();
    for (const listener of this.hudListeners) listener(snap);
  }

  private publishDebug(): void {
    window.__signal = {
      ready: true,
      getHud: () => this.snapshot(),
      startMode: (mode) => {
        void this.startMode(mode);
      },
      startEncounter: (encounter) => {
        void this.startEncounter(encounter);
      },
      fire: () => this.tryFire(),
      reload: () => this.reload(),
      setScreen: (screen) => this.setScreen(screen),
      captureTick: () => this.interact(),
      weaponReady: (id) => this.assets.weaponReady(id),
      propsReady: () => this.assets.propsReady(),
      gunsmithFrame: () => {
        if (!this.gunsmithTagger) return null;
        this.gunsmithTagger.root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(this.gunsmithTagger.root);
        const corners = [
          new THREE.Vector3(box.min.x, box.min.y, box.min.z),
          new THREE.Vector3(box.min.x, box.min.y, box.max.z),
          new THREE.Vector3(box.min.x, box.max.y, box.min.z),
          new THREE.Vector3(box.min.x, box.max.y, box.max.z),
          new THREE.Vector3(box.max.x, box.min.y, box.min.z),
          new THREE.Vector3(box.max.x, box.min.y, box.max.z),
          new THREE.Vector3(box.max.x, box.max.y, box.min.z),
          new THREE.Vector3(box.max.x, box.max.y, box.max.z),
        ];
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const corner of corners) {
          const projected = corner.project(this.camera);
          minX = Math.min(minX, projected.x);
          maxX = Math.max(maxX, projected.x);
          minY = Math.min(minY, projected.y);
          maxY = Math.max(maxY, projected.y);
        }
        const safe = this.gunsmithSafeNdc();
        const fits = minX >= safe.left - 0.02 && maxX <= safe.right + 0.02 && minY >= safe.bottom - 0.02 && maxY <= safe.top + 0.02;
        return { minX, maxX, minY, maxY, fits, safe };
      },
      operators: () => {
        const root = this.showcase?.operator.root;
        const box = root ? new THREE.Box3().setFromObject(root) : null;
        return {
          loaded: this.assets.loadedOperators,
          clip: this.assets.playingClip,
          visible: root?.visible ?? false,
          scale: root?.scale.x ?? 0,
          minY: box?.min.y ?? null,
          maxY: box?.max.y ?? null,
          childCount: root?.children.length ?? 0,
        };
      },
      stats: () => ({
        softwareGl: this.softwareGl,
        calls: this.renderer.info.render.calls,
        triangles: this.renderer.info.render.triangles,
        shadows: this.renderer.shadowMap.enabled,
      }),
      fighters: () =>
        this.fighters.map((fighter) => {
          let footY = Number.POSITIVE_INFINITY;
          fighter.view.root.updateMatrixWorld(true);
          fighter.view.root.traverse((obj) => {
            if (!/foot/i.test(obj.name)) return;
            const pos = new THREE.Vector3();
            obj.getWorldPosition(pos);
            footY = Math.min(footY, pos.y);
          });
          return { name: fighter.name, team: fighter.team, tagged: fighter.tagged, visible: fighter.view.root.visible, y: fighter.view.root.position.y, footY, z: fighter.z, x: fighter.x };
        }),
      matchInfo: () => ({
        humans: this.fighters.filter((fighter) => fighter.human).length,
        remotes: this.matchRemotes.length,
        cameraLive: this.cameraLive,
        cameraBlocked: this.cameraBlocked,
        squadLabel: this.squadLabel,
      }),
      debugTagNearestRival: () => {
        const rival = this.fighters.find((fighter) => fighter.team === "rival" && !fighter.tagged);
        if (rival) this.damageFighter(rival, 999);
        return this.snapshot();
      },
    };
  }
}


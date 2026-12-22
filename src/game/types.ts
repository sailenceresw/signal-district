export type Screen =
  | "title"
  | "play"
  | "map"
  | "loadout"
  | "store"
  | "about"
  | "privacy";

export type BattleMode = "skirmish" | "holdout" | "ar" | "campaign";

export type EncounterKind = "node" | "patrol" | "drones" | "supply" | "ammo" | "boss" | "sponsor";

export interface EncounterSpec {
  id: string;
  kind: EncounterKind;
  name: string;
  lat: number;
  lng: number;
  threat: "Low" | "Medium" | "High" | "Extreme";
  defenders: string;
  reward: string;
  sponsor?: boolean;
}

export type Team = "ally" | "rival" | "neutral";

export type WeaponId = "viper" | "spectre" | "atlas" | "kestrel" | "ghost" | "longbow" | "titan" | "kobra";

export type FireMode = "auto" | "burst" | "semi" | "bolt" | "pump";

export type WeaponSlot = "primary" | "secondary" | "sidearm";

export type AttachmentSlot = "optic" | "barrel" | "core" | "grip";

export type SkinId = "field-grey" | "rescue-orange" | "titanium-field" | "storm-slate";

export type CoverKind =
  | "car"
  | "barrier"
  | "planter"
  | "shelter"
  | "utility"
  | "corner";

export interface Vec2 {
  x: number;
  z: number;
}

export interface Aabb {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  blocksShot: boolean;
}

export interface CoverPoint {
  id: string;
  x: number;
  z: number;
  peekX: number;
  peekZ: number;
  kind: CoverKind;
}

export interface RelayNodeState {
  id: string;
  label: string;
  x: number;
  z: number;
  owner: Team;
  progress: number;
  contested: boolean;
}

export interface WeaponDef {
  id: WeaponId;
  name: string;
  role: string;
  damage: number;
  fireInterval: number;
  heatPerShot: number;
  coolRate: number;
  magSize: number;
  reloadTime: number;
  recoil: number;
  adsZoom: number;
  spread: number;
  range: number;
  burst: number;
  reserveMax: number;
  fireMode: FireMode;
  pellets: number;
  slot: WeaponSlot;
}

export interface AttachmentDef {
  id: string;
  slot: AttachmentSlot;
  name: string;
  recoilMul: number;
  fireMul: number;
  heatMul: number;
  zoomMul: number;
  spreadMul: number;
}

export interface LoadoutState {
  weapon: WeaponId;
  primary: WeaponId;
  secondary: WeaponId;
  sidearm: WeaponId;
  attachments: Record<AttachmentSlot, string>;
  skin: SkinId;
  callsign: string;
  founderPass: boolean;
  ownedSkins: SkinId[];
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind: "player" | "ally" | "rival" | "drone" | "node" | "crate" | "ammo" | "medkit" | "armor" | "drop" | "boss";
  owner?: Team;
}

export interface HudSnapshot {
  screen: Screen;
  playing: boolean;
  mode: BattleMode | null;
  chapter: number;
  chapterTitle: string;
  objective: string;
  health: number;
  shield: number;
  heat: number;
  mag: number;
  reserve: number;
  reloading: boolean;
  ads: boolean;
  muted: boolean;
  taggedOut: boolean;
  smoke: number;
  emp: number;
  radio: string[];
  damageDirs: number[];
  nodes: RelayNodeState[];
  minimap: MinimapBlip[];
  playerX: number;
  playerZ: number;
  yaw: number;
  allyScore: number;
  rivalScore: number;
  wave: number;
  bossHp: number | null;
  bossMax: number | null;
  gpsEnabled: boolean;
  gpsLabel: string;
  arLive: boolean;
  arFallback: boolean;
  cameraStatus: string;
  gyroOn: boolean;
  cameraLive: boolean;
  cameraBlocked: boolean;
  practicePreview: boolean;
  squadLabel: string;
  fireMode: FireMode;
  reloadProgress: number;
  lowAmmo: boolean;
  kills: number;
  deaths: number;
  respawnIn: number;
  scoreboard: Array<{ name: string; team: string; kills: number; deaths: number; score: number }>;
  slots: Array<{ slot: WeaponSlot; id: WeaponId; name: string; active: boolean }>;
  encounterId: string | null;
  encounterName: string;
  victory: boolean;
  passXp: number;
  passLevel: number;
  smokeFx: boolean;
  empFx: boolean;
  weaponName: string;
  callsign: string;
  skin: SkinId;
  inCover: boolean;
  hitMarker: boolean;
  lowArmor: boolean;
  prompt: string;
  toast: string;
  founderPass: boolean;
  piUser: string;
  demoMode: boolean;
}

export interface CosmeticItem {
  id: string;
  name: string;
  kind: "skin" | "badge" | "pass";
  skin?: SkinId;
  amount: number;
  blurb: string;
}

export const WEAPON_ORDER: WeaponId[] = ["viper", "spectre", "atlas", "kestrel", "ghost", "longbow", "titan", "kobra"];

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  viper: {
    id: "viper",
    name: "AK-47",
    role: "Assault Rifle",
    damage: 18,
    fireInterval: 0.1,
    heatPerShot: 6.5,
    coolRate: 22,
    magSize: 30,
    reserveMax: 150,
    reloadTime: 1.35,
    recoil: 0.018,
    adsZoom: 1.15,
    spread: 0.016,
    range: 68,
    burst: 3,
    fireMode: "auto",
    pellets: 1,
    slot: "primary",
  },
  spectre: {
    id: "spectre",
    name: "STEN SMG",
    role: "SMG / PDW",
    damage: 13,
    fireInterval: 0.065,
    heatPerShot: 4.8,
    coolRate: 20,
    magSize: 36,
    reserveMax: 180,
    reloadTime: 1.25,
    recoil: 0.012,
    adsZoom: 1.08,
    spread: 0.024,
    range: 42,
    burst: 1,
    fireMode: "auto",
    pellets: 1,
    slot: "primary",
  },
  atlas: {
    id: "atlas",
    name: "M4 Carbine",
    role: "Tactical Carbine",
    damage: 20,
    fireInterval: 0.09,
    heatPerShot: 6,
    coolRate: 20,
    magSize: 30,
    reserveMax: 120,
    reloadTime: 1.45,
    recoil: 0.016,
    adsZoom: 1.35,
    spread: 0.01,
    range: 78,
    burst: 3,
    fireMode: "burst",
    pellets: 1,
    slot: "primary",
  },
  kestrel: {
    id: "kestrel",
    name: "Shotgun",
    role: "Semi-Auto Shotgun",
    damage: 9,
    fireInterval: 0.72,
    heatPerShot: 14,
    coolRate: 16,
    magSize: 8,
    reserveMax: 40,
    reloadTime: 2.1,
    recoil: 0.046,
    adsZoom: 1.05,
    spread: 0.07,
    range: 28,
    burst: 1,
    fireMode: "pump",
    pellets: 8,
    slot: "primary",
  },
  ghost: {
    id: "ghost",
    name: "SCAR-H",
    role: "DMR",
    damage: 36,
    fireInterval: 0.34,
    heatPerShot: 11,
    coolRate: 16,
    magSize: 12,
    reserveMax: 48,
    reloadTime: 1.7,
    recoil: 0.03,
    adsZoom: 2,
    spread: 0.006,
    range: 120,
    burst: 1,
    fireMode: "semi",
    pellets: 1,
    slot: "primary",
  },
  longbow: {
    id: "longbow",
    name: "Bolt-Action Sniper",
    role: "Bolt-Action Sniper",
    damage: 72,
    fireInterval: 1.15,
    heatPerShot: 18,
    coolRate: 14,
    magSize: 5,
    reserveMax: 25,
    reloadTime: 2.2,
    recoil: 0.055,
    adsZoom: 4,
    spread: 0.002,
    range: 160,
    burst: 1,
    fireMode: "bolt",
    pellets: 1,
    slot: "primary",
  },
  titan: {
    id: "titan",
    name: "Heavy / Flamethrower",
    role: "Heavy / Flamethrower",
    damage: 16,
    fireInterval: 0.085,
    heatPerShot: 4.2,
    coolRate: 14,
    magSize: 60,
    reserveMax: 180,
    reloadTime: 2.6,
    recoil: 0.02,
    adsZoom: 1.2,
    spread: 0.02,
    range: 84,
    burst: 1,
    fireMode: "auto",
    pellets: 1,
    slot: "primary",
  },
  kobra: {
    id: "kobra",
    name: "Service Pistol",
    role: "Sidearm",
    damage: 22,
    fireInterval: 0.18,
    heatPerShot: 8,
    coolRate: 24,
    magSize: 15,
    reserveMax: 75,
    reloadTime: 1.05,
    recoil: 0.022,
    adsZoom: 1.1,
    spread: 0.02,
    range: 36,
    burst: 1,
    fireMode: "semi",
    pellets: 1,
    slot: "sidearm",
  },
};

export const ATTACHMENTS: AttachmentDef[] = [
  { id: "reflex", slot: "optic", name: "Glass Reflex", recoilMul: 1, fireMul: 1, heatMul: 1, zoomMul: 1, spreadMul: 1 },
  { id: "magnifier", slot: "optic", name: "2x Field Magnifier", recoilMul: 1.05, fireMul: 1, heatMul: 1, zoomMul: 1.28, spreadMul: 0.82 },
  { id: "iron-hood", slot: "optic", name: "Hooded Irons", recoilMul: 0.92, fireMul: 1, heatMul: 1, zoomMul: 0.92, spreadMul: 1.08 },
  { id: "short-emitter", slot: "barrel", name: "Short Emitter", recoilMul: 1.08, fireMul: 0.92, heatMul: 1.05, zoomMul: 1, spreadMul: 1.12 },
  { id: "ported-emitter", slot: "barrel", name: "Ported Emitter", recoilMul: 0.82, fireMul: 1.04, heatMul: 0.92, zoomMul: 1, spreadMul: 0.95 },
  { id: "long-bore", slot: "barrel", name: "Long Bore", recoilMul: 1.12, fireMul: 1.1, heatMul: 1.08, zoomMul: 1.06, spreadMul: 0.78 },
  { id: "stock-core", slot: "core", name: "Stock Pulse Core", recoilMul: 1, fireMul: 1, heatMul: 1, zoomMul: 1, spreadMul: 1 },
  { id: "cool-core", slot: "core", name: "Vented Cool Core", recoilMul: 1, fireMul: 1.06, heatMul: 0.72, zoomMul: 1, spreadMul: 1.04 },
  { id: "hot-core", slot: "core", name: "High-Cycle Core", recoilMul: 1.1, fireMul: 0.84, heatMul: 1.22, zoomMul: 1, spreadMul: 1.1 },
  { id: "field-grip", slot: "grip", name: "Field Grip", recoilMul: 1, fireMul: 1, heatMul: 1, zoomMul: 1, spreadMul: 1 },
  { id: "angled-grip", slot: "grip", name: "Angled Grip", recoilMul: 0.86, fireMul: 0.98, heatMul: 1, zoomMul: 1, spreadMul: 0.94 },
  { id: "stabil-grip", slot: "grip", name: "Stabilizer Grip", recoilMul: 0.78, fireMul: 1.05, heatMul: 1.02, zoomMul: 1, spreadMul: 0.9 },
];

export const COSMETICS: CosmeticItem[] = [
  {
    id: "skin-rescue-orange",
    name: "Rescue Orange",
    kind: "skin",
    skin: "rescue-orange",
    amount: 0.25,
    blurb: "High-visibility field finish. Cosmetic only.",
  },
  {
    id: "skin-titanium-field",
    name: "Titanium Field",
    kind: "skin",
    skin: "titanium-field",
    amount: 0.4,
    blurb: "Brushed titanium furniture. Cosmetic only.",
  },
  {
    id: "skin-storm-slate",
    name: "Storm Slate",
    kind: "skin",
    skin: "storm-slate",
    amount: 0.4,
    blurb: "Weathered slate polymer. Cosmetic only.",
  },
  {
    id: "badge-callsign",
    name: "Operator Callsign Badge",
    kind: "badge",
    amount: 0.15,
    blurb: "Shows a custom callsign on the field HUD.",
  },
  {
    id: "pass-founder",
    name: "Field Founder Pass",
    kind: "pass",
    amount: 1,
    blurb: "Cosmetic plaza pennant and founder badge. No combat stats.",
  },
];

export const DEFAULT_LOADOUT: LoadoutState = {
  weapon: "viper",
  primary: "viper",
  secondary: "spectre",
  sidearm: "kobra",
  attachments: {
    optic: "reflex",
    barrel: "ported-emitter",
    core: "stock-core",
    grip: "field-grip",
  },
  skin: "field-grey",
  callsign: "FIELD-OP",
  founderPass: false,
  ownedSkins: ["field-grey"],
};

export function isSidearmWeapon(id: WeaponId): boolean {
  return WEAPONS[id]?.slot === "sidearm";
}

export function attachmentById(id: string): AttachmentDef {
  const found = ATTACHMENTS.find((item) => item.id === id);
  if (!found) {
    return ATTACHMENTS[0];
  }
  return found;
}

export function resolvedWeapon(loadout: LoadoutState): WeaponDef {
  const base = WEAPONS[loadout.weapon] ?? WEAPONS.viper;
  const mods = (Object.keys(loadout.attachments) as AttachmentSlot[]).map((slot) =>
    attachmentById(loadout.attachments[slot]),
  );
  const mul = mods.reduce(
    (acc, mod) => ({
      recoilMul: acc.recoilMul * mod.recoilMul,
      fireMul: acc.fireMul * mod.fireMul,
      heatMul: acc.heatMul * mod.heatMul,
      zoomMul: acc.zoomMul * mod.zoomMul,
      spreadMul: acc.spreadMul * mod.spreadMul,
    }),
    { recoilMul: 1, fireMul: 1, heatMul: 1, zoomMul: 1, spreadMul: 1 },
  );
  return {
    ...base,
    fireInterval: base.fireInterval * mul.fireMul,
    heatPerShot: base.heatPerShot * mul.heatMul,
    recoil: base.recoil * mul.recoilMul,
    adsZoom: base.adsZoom * mul.zoomMul,
    spread: base.spread * mul.spreadMul,
  };
}

export function skinAccent(skin: SkinId): number {
  switch (skin) {
    case "field-grey":
      return 0xc46a2d;
    case "rescue-orange":
      return 0xe06a1a;
    case "titanium-field":
      return 0x9aa3ad;
    case "storm-slate":
      return 0x5d6b78;
    default: {
      const exhaustive: never = skin;
      return exhaustive;
    }
  }
}

export function chapterCopy(chapter: number): { title: string; objective: string } {
  switch (chapter) {
    case 1:
      return {
        title: "Chapter 1 — First Block",
        objective: "Win the opening street fight and recalibrate Relay Node A.",
      };
    case 2:
      return {
        title: "Chapter 2 — The District Grid",
        objective: "Fight block to block with your squad. Capture Relay Nodes and hold the crosswalks.",
      };
    case 3:
      return {
        title: "Chapter 3 — The District Commander",
        objective: "Tag out the District Commander on the plaza and restore the mesh.",
      };
    default:
      return {
        title: "Signal District",
        objective: "Restore neighbourhood signal across the district.",
      };
  }
}

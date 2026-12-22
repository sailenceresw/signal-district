import { DEFAULT_LOADOUT, WEAPONS, isSidearmWeapon, type LoadoutState, type SkinId, type WeaponId } from "./types";

const KEY = "signal-district-loadout-v2";
const CALLSIGNS = ["VIPER", "RELAY", "MESA", "PIKE", "ROOK", "HALO", "KITE", "NOVA"];

export function freshCallsign(): string {
  const prefix = CALLSIGNS[Math.floor(Math.random() * CALLSIGNS.length)] ?? "VIPER";
  const n = 10 + Math.floor(Math.random() * 89);
  return `${prefix}-${n}`;
}

function validWeapon(id: string | undefined, fallback: WeaponId): WeaponId {
  return id && id in WEAPONS ? (id as WeaponId) : fallback;
}

export function loadLoadout(): LoadoutState {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem("signal-district-loadout-v1");
    if (!raw) {
      const callsign = freshCallsign();
      const next = { ...DEFAULT_LOADOUT, callsign, attachments: { ...DEFAULT_LOADOUT.attachments }, ownedSkins: [...DEFAULT_LOADOUT.ownedSkins] };
      saveLoadout(next);
      return next;
    }
    const parsed = JSON.parse(raw) as Partial<LoadoutState> & { weapon?: string };
    const callsign = !parsed.callsign || parsed.callsign === "FIELD-OP" ? freshCallsign() : parsed.callsign;
    const primary = validWeapon(parsed.primary ?? parsed.weapon, "viper");
    const next: LoadoutState = {
      ...DEFAULT_LOADOUT,
      ...parsed,
      weapon: validWeapon(parsed.weapon, primary),
      primary,
      secondary: validWeapon(parsed.secondary, "spectre"),
      sidearm: (() => {
        const next = validWeapon(parsed.sidearm, "kobra");
        return isSidearmWeapon(next) ? next : "kobra";
      })(),
      callsign,
      attachments: { ...DEFAULT_LOADOUT.attachments, ...parsed.attachments },
      ownedSkins: parsed.ownedSkins?.length ? parsed.ownedSkins : ["field-grey"],
    };
    saveLoadout(next);
    return next;
  } catch {
    return { ...DEFAULT_LOADOUT, callsign: freshCallsign(), attachments: { ...DEFAULT_LOADOUT.attachments }, ownedSkins: [...DEFAULT_LOADOUT.ownedSkins] };
  }
}

export function saveLoadout(loadout: LoadoutState): void {
  localStorage.setItem(KEY, JSON.stringify(loadout));
}

export function grantSkin(loadout: LoadoutState, skin: SkinId): LoadoutState {
  const owned = loadout.ownedSkins.includes(skin) ? loadout.ownedSkins : [...loadout.ownedSkins, skin];
  return { ...loadout, ownedSkins: owned, skin };
}

const MAP_KEY = "signal-district-map-v2";
const PASS_KEY = "signal-district-pass-v2";

export interface MapProgress {
  allied: string[];
}

export interface PassProgress {
  xp: number;
}

export function loadMapProgress(): MapProgress {
  try {
    const raw = localStorage.getItem(MAP_KEY);
    if (!raw) return { allied: [] };
    const parsed = JSON.parse(raw) as MapProgress;
    return { allied: Array.isArray(parsed.allied) ? parsed.allied : [] };
  } catch {
    return { allied: [] };
  }
}

export function markEncounterAllied(id: string): MapProgress {
  const current = loadMapProgress();
  if (!current.allied.includes(id)) {
    current.allied.push(id);
    localStorage.setItem(MAP_KEY, JSON.stringify(current));
  }
  return current;
}

export function loadPassProgress(): PassProgress {
  try {
    const raw = localStorage.getItem(PASS_KEY);
    if (!raw) return { xp: 0 };
    const parsed = JSON.parse(raw) as PassProgress;
    return { xp: Number.isFinite(parsed.xp) ? parsed.xp : 0 };
  } catch {
    return { xp: 0 };
  }
}

export function addPassXp(amount: number): PassProgress {
  const next = { xp: loadPassProgress().xp + amount };
  localStorage.setItem(PASS_KEY, JSON.stringify(next));
  return next;
}

export function passLevelFromXp(xp: number): number {
  return Math.min(30, 1 + Math.floor(xp / 120));
}

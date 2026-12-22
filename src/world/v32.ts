import type { WeaponId } from "../game/types";

export type PropKind = "ammo" | "armor" | "medkit" | "drop" | "supply" | "case" | "grenade" | "loose";

export const WEAPON_GLB: Record<WeaponId, string> = {
  viper: "/assets/v32/weapons/01_ak47.glb",
  spectre: "/assets/v32/weapons/02_sten_smg.glb",
  atlas: "/assets/v32/weapons/03_m4_carbine.glb",
  kestrel: "/assets/v32/weapons/04_shotgun.glb",
  ghost: "/assets/v32/weapons/05_scar_h.glb",
  longbow: "/assets/v32/weapons/06_sniper_bolt.glb",
  titan: "/assets/v32/weapons/07_heavy_flamethrower.glb",
  kobra: "/assets/v32/weapons/08_service_pistol.glb",
};

export const PROP_GLB: Record<PropKind, string> = {
  ammo: "/assets/v32/props/prop_ammo_box.glb",
  armor: "/assets/v32/props/prop_military_crate.glb",
  medkit: "/assets/v32/props/prop_medkit.glb",
  drop: "/assets/v32/props/prop_supply_drop_crate.glb",
  supply: "/assets/v32/props/prop_metal_crate.glb",
  case: "/assets/v32/props/prop_gun_case.glb",
  grenade: "/assets/v32/props/prop_stick_grenade.glb",
  loose: "/assets/v32/props/prop_loose_ammo.glb",
};

export const PROP_SCALE: Record<PropKind, number> = {
  ammo: 2.4,
  armor: 1,
  medkit: 1.25,
  drop: 0.72,
  supply: 0.58,
  case: 0.78,
  grenade: 1.35,
  loose: 2.8,
};

export const PORTRAITS = {
  male: "/assets/v32/portraits/portrait_male_soldier.webp",
  female: "/assets/v32/portraits/portrait_female_soldier.webp",
  scifi: "/assets/v32/portraits/portrait_scifi_operator.webp",
  menuMale: "/assets/v32/portraits/menu_male_soldier.webp",
  menuFemale: "/assets/v32/portraits/menu_female_soldier.webp",
} as const;

export const V32_ASSET_URLS = [
  ...Object.values(WEAPON_GLB),
  ...Object.values(PROP_GLB),
  ...Object.values(PORTRAITS),
];

export function portraitForSpeaker(speaker: string): string {
  switch (speaker) {
    case "JUNE":
      return PORTRAITS.female;
    case "MASON":
      return PORTRAITS.male;
    case "NOVA":
      return PORTRAITS.scifi;
    case "HALCYON":
      return PORTRAITS.scifi;
    default:
      return PORTRAITS.male;
  }
}

export function portraitForName(name: string, index = 0): string {
  const key = name.toUpperCase();
  if (key.includes("JUNE") || key.includes("MESA") || key.includes("NOVA")) return PORTRAITS.female;
  if (key.includes("HALCYON")) return PORTRAITS.scifi;
  if (index % 3 === 1) return PORTRAITS.female;
  if (index % 3 === 2) return PORTRAITS.scifi;
  return PORTRAITS.male;
}

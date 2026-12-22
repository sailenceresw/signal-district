import type { EncounterKind, EncounterSpec } from "../game/types";
import type { CityPreset } from "./cities";

function hash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function offset(lat: number, lng: number, eastM: number, northM: number): { lat: number; lng: number } {
  const dLat = northM / 111320;
  const dLng = eastM / (111320 * Math.cos((lat * Math.PI) / 180));
  return { lat: lat + dLat, lng: lng + dLng };
}

function spec(
  city: CityPreset,
  id: string,
  kind: EncounterKind,
  name: string,
  east: number,
  north: number,
  threat: EncounterSpec["threat"],
  defenders: string,
  reward: string,
  sponsor = false,
): EncounterSpec {
  const pos = offset(city.lat, city.lng, east, north);
  return { id: `${city.id}-${id}`, kind, name, lat: pos.lat, lng: pos.lng, threat, defenders, reward, sponsor };
}

export function encountersFor(city: CityPreset): EncounterSpec[] {
  const j = (key: string, span: number): number => (hash(`${city.id}:${key}`) - 0.5) * span;
  return [
    spec(city, "node-a", "node", "Relay Node A · Crosswalk", 210 + j("a", 8), 130 + j("an", 6), "Medium", "2 rival operators holding the crossing", "Node control + 80 pass XP"),
    spec(city, "node-b", "node", "Relay Node B · Corner Shop", -250 + j("b", 8), 170 + j("bn", 6), "Medium", "Rival squad on the shop corner", "Node control + 80 pass XP"),
    spec(city, "node-c", "node", "Relay Node C · Park Gate", 120 + j("c", 6), -280 + j("cn", 6), "High", "Rival fireteam holding the gate", "Node control + 90 pass XP"),
    spec(city, "node-d", "node", "Relay Node D · Transit Halt", -190 + j("d", 6), -210 + j("dn", 6), "Medium", "Rival overwatch on the halt", "Node control + 80 pass XP"),
    spec(city, "node-e", "node", "Relay Node E · Market Lane", 330 + j("e", 8), -70 + j("en", 6), "High", "Hostile node with a rival screen", "Node control + 100 pass XP"),
    spec(city, "node-f", "node", "Relay Node F · Courtyard", -340 + j("f", 8), 40 + j("fn", 6), "Low", "Neutral cabinet, light watch", "Node control + 70 pass XP"),
    spec(city, "patrol-1", "patrol", "Rival Squad Patrol", 40 + j("p1", 12), 200 + j("p1n", 10), "High", "3 rival operators on a block loop", "Squad wipe + 110 pass XP"),
    spec(city, "patrol-2", "patrol", "Alley Fireteam", -70 + j("p2", 10), -80 + j("p2n", 8), "Medium", "2 rivals peeking from cover", "Squad wipe + 90 pass XP"),
    spec(city, "drones-1", "drones", "Rival Overwatch · Roofline", 210 + j("d1", 10), 170 + j("d1n", 8), "High", "Rival fireteam using a recon ping", "Street clear + 100 pass XP"),
    spec(city, "drones-2", "drones", "Alley Spotters", -170 + j("d2", 8), 230 + j("d2n", 8), "Medium", "2 rival operators on a side street", "Street clear + 90 pass XP"),
    spec(city, "supply-1", "supply", "Field Supply Drop", 120 + j("s1", 8), -90 + j("s1n", 8), "Low", "Light rival watch", "Ammo, armor, medkit, throwables"),
    spec(city, "supply-2", "supply", "Crate Cache · Loading Bay", -40 + j("s2", 8), 55 + j("s2n", 6), "Low", "Unattended after the last sweep", "Gear crate + 40 pass XP"),
    spec(city, "ammo-1", "ammo", "Ammo Crate · Bus Shelter", 80 + j("am1", 6), 40 + j("am1n", 6), "Low", "Unattended ammo crate", "Reserve ammo restock"),
    spec(city, "ammo-2", "ammo", "Ammo Crate · Alley Dock", -130 + j("am2", 6), -20 + j("am2n", 6), "Low", "Street ammo cache", "Reserve ammo restock"),
    spec(city, "boss", "boss", `District Commander · ${city.plaza}`, 10, -20, "Extreme", "Heavy District Commander holding the plaza", "Boss clear + 220 pass XP"),
    spec(city, "sponsor-cafe", "sponsor", "Demo Sponsor · Corner Café", 55, 40, "Low", "Sponsored relay preview, local foot traffic", "Cosmetic venue badge preview", true),
    spec(city, "sponsor-venue", "sponsor", "Demo Sponsor · Night Market", -100, -50, "Low", "Sponsored plaza pin for neighbourhood events", "Sponsored node preview", true),
  ];
}

export function haversineMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = 6371000;
  const dLat = ((bLat - aLat) * Math.PI) / 180;
  const dLng = ((bLng - aLng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((aLat * Math.PI) / 180) * Math.cos((bLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function patrolOffset(time: number, seed: number): { east: number; north: number } {
  const t = time * 0.18 + seed;
  return { east: Math.cos(t) * 28, north: Math.sin(t * 0.85) * 22 };
}

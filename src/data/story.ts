import type { WeaponId } from "../game/types";

export type Speaker = "JUNE" | "MASON" | "NOVA" | "HALCYON";

export interface StoryChapter {
  id: number;
  code: string;
  title: string;
  brief: string;
  mode: "ar" | "skirmish" | "holdout";
  weapon?: WeaponId;
}

export interface IntelFile {
  id: string;
  title: string;
  speaker: Speaker;
  snippet: string;
}

export const STORY_PREMISE =
  "BLACKWIRE hijacked the city relays. RELAY / District 07 takes the streets back before Midnight Zero Hour.";

export const CHAPTERS: StoryChapter[] = [
  { id: 1, code: "EP 01", title: "First Bar", brief: "Clear the nearest jammed Relay Node. AK-47. First ammo crate.", mode: "ar", weapon: "viper" },
  { id: 2, code: "EP 02", title: "Dead Drop", brief: "Intercept the Blackwire crate: M4 Carbine, STEN SMG, City Hall drive.", mode: "skirmish", weapon: "atlas" },
  { id: 3, code: "EP 03", title: "Friendly Fire", brief: "Hold three street relays with your squad.", mode: "skirmish" },
  { id: 4, code: "EP 04", title: "Cross-Channel", brief: "Halcyon hijacks comms. Mason vanishes mid-extraction.", mode: "holdout" },
  { id: 5, code: "EP 05", title: "Overwatch", brief: "Trace Mason's beacon with the bolt-action sniper and Recon.", mode: "ar", weapon: "longbow" },
  { id: 6, code: "EP 06", title: "Zero Hour", brief: "Raid the Central Relay Spire. Season 2: Ghost Grid is already moving.", mode: "holdout" },
];

export const INTEL: IntelFile[] = [
  { id: "01", title: "Rolling Blackout", speaker: "JUNE", snippet: "Grid drop started on the east feed. Not weather. Someone is keying the relays." },
  { id: "02", title: "Amber Handshake", speaker: "NOVA", snippet: "Blackwire badges still ping old telecom certs. Halcyon signed half of them." },
  { id: "03", title: "Crate Manifest", speaker: "MASON", snippet: "Dead drop listed M4 carbines and a City Hall drive. We take both." },
  { id: "04", title: "Drive Header", speaker: "JUNE", snippet: "The drive is not city payroll. It is a relay kill-list timed to midnight." },
  { id: "05", title: "Squad Net", speaker: "MASON", snippet: "Three relays, one block. If we lose the middle, the street goes dark." },
  { id: "06", title: "Open Mic", speaker: "HALCYON", snippet: "You are borrowing my network, District 07. Return the keys." },
  { id: "07", title: "Last Mason Ping", speaker: "JUNE", snippet: "Mason's channel cut during extraction. Beacon still walks north." },
  { id: "08", title: "Beacon Drift", speaker: "NOVA", snippet: "The sniper glass can see the beacon strobe. Recon confirms the alley." },
  { id: "09", title: "Spire Access", speaker: "MASON", snippet: "If this is me: Central Spire, west stair, do not trust the amber lights." },
  { id: "10", title: "Zero Hour Clock", speaker: "JUNE", snippet: "Midnight is not a metaphor. The kill-list writes when the spire locks." },
  { id: "11", title: "Halcyon Offer", speaker: "HALCYON", snippet: "Stand down and District 07 keeps power. Keep climbing and the city stays dark." },
  { id: "12", title: "Ghost Grid", speaker: "NOVA", snippet: "Spire core is quiet. A second mesh just woke under the river. Season 2 is live." },
];

export const WEAPON_LORE: Record<WeaponId, string> = {
  viper: "Slot 1 Assault Rifle. June stamped the first AK-47 batch for District 07.",
  spectre: "Slot 2 SMG / PDW. Blackwire STEN recovered from a stairwell cache.",
  atlas: "Slot 3 Tactical Carbine. Mason's M4 pattern, rebuilt by Nova for tight streets.",
  kestrel: "Slot 4 Shotgun. Breach gun from a Relay doorway team.",
  ghost: "Slot 5 DMR. SCAR-H Nova tuned for relay glass.",
  longbow: "Slot 6 Bolt-Action Sniper. Overwatch rifle used to chase Mason's beacon.",
  titan: "Slot 7 Heavy / Flamethrower. Support kit Blackwire left on a plaza truck.",
  kobra: "Slot 8 Sidearm. Halcyon's old service pistol, stripped of the exec crest.",
};

export const DAILY_CONTRACTS = [
  "Secure 2 Ammo Crates & hit 12 tags",
  "Open 1 Supply Drop & tag 8 rivals",
  "Decrypt 1 Intel File & hold a Relay Node",
];

export function dailyContract(date = new Date()): string {
  const key = date.toISOString().slice(0, 10);
  let hash = 0;
  for (const ch of key) hash = (hash + ch.charCodeAt(0)) % DAILY_CONTRACTS.length;
  return DAILY_CONTRACTS[hash] ?? DAILY_CONTRACTS[0];
}

export function speakerTone(speaker: Speaker): "cyan" | "amber" {
  return speaker === "HALCYON" ? "amber" : "cyan";
}

export function beatLine(beat: "start" | "lowAmmo" | "drop" | "intel" | "boss" | "victory" | "defeat" | "hijack", chapter: number): { speaker: Speaker; line: string } {
  switch (beat) {
    case "start":
      return chapter >= 4
        ? { speaker: "JUNE", line: "Channel is thin. Stay on cyan. Midnight is close." }
        : { speaker: "MASON", line: "District 07, move. First bar is the jammed relay." };
    case "lowAmmo":
      return { speaker: "NOVA", line: "Mag is low. Crate or reload, now." };
    case "drop":
      return { speaker: "JUNE", line: "Supply drop inbound. Grab it before Blackwire does." };
    case "intel":
      return { speaker: "NOVA", line: "Intel decrypted. Check the dossier when you are clear." };
    case "boss":
      return { speaker: "HALCYON", line: "Central Spire is mine. Turn back." };
    case "victory":
      return chapter >= 6
        ? { speaker: "NOVA", line: "Spire is quiet. Ghost Grid just answered from under the river." }
        : { speaker: "JUNE", line: "Block is ours. Next relay is already flickering." };
    case "defeat":
      return { speaker: "MASON", line: "Tagged out. Reset and get back on the street." };
    case "hijack":
      return { speaker: "HALCYON", line: "Mason is off the net. Keep talking and I will cut yours too." };
    default: {
      const exhaustive: never = beat;
      return exhaustive;
    }
  }
}

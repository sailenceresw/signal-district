import type { CoverPoint, Team } from "./types";

export type AiState = "reposition" | "cover" | "peek" | "flank" | "push" | "engage";

export interface FighterMind {
  state: AiState;
  coverId: string | null;
  timer: number;
  peeking: boolean;
  telegraph: number;
}

export function createMind(): FighterMind {
  return { state: "reposition", coverId: null, timer: 0, peeking: false, telegraph: 0 };
}

export function pickCover(
  covers: CoverPoint[],
  fromX: number,
  fromZ: number,
  threatX: number,
  threatZ: number,
  occupied: Set<string>,
): CoverPoint | null {
  let best: CoverPoint | null = null;
  let bestScore = -Infinity;
  for (const cover of covers) {
    if (occupied.has(cover.id)) {
      continue;
    }
    const distSelf = Math.hypot(cover.x - fromX, cover.z - fromZ);
    const distThreat = Math.hypot(cover.x - threatX, cover.z - threatZ);
    const awayFromThreat = distThreat - Math.hypot(fromX - threatX, fromZ - threatZ);
    const score = distThreat * 0.35 - distSelf * 0.55 + awayFromThreat * 0.2;
    if (distSelf < 28 && score > bestScore) {
      bestScore = score;
      best = cover;
    }
  }
  return best;
}

export function flankCover(
  covers: CoverPoint[],
  threatX: number,
  threatZ: number,
  selfX: number,
  selfZ: number,
  occupied: Set<string>,
): CoverPoint | null {
  const side = Math.sign((selfX - threatX) * 0.7 + (selfZ - threatZ) * 0.3) || 1;
  let best: CoverPoint | null = null;
  let bestScore = -Infinity;
  for (const cover of covers) {
    if (occupied.has(cover.id)) {
      continue;
    }
    const lateral = (cover.x - threatX) * side;
    const dist = Math.hypot(cover.x - selfX, cover.z - selfZ);
    const score = lateral * 0.4 - dist * 0.3;
    if (score > bestScore) {
      bestScore = score;
      best = cover;
    }
  }
  return best;
}

export function nextMind(
  mind: FighterMind,
  dt: number,
  seesThreat: boolean,
  underFire: boolean,
  team: Team,
): FighterMind {
  const next = { ...mind, timer: mind.timer - dt, telegraph: Math.max(0, mind.telegraph - dt) };
  if (next.timer > 0) {
    return next;
  }
  if (underFire && next.state !== "cover") {
    next.state = "cover";
    next.peeking = false;
    next.timer = 0.6;
    return next;
  }
  switch (next.state) {
    case "reposition":
      next.state = "cover";
      next.timer = 0.4;
      break;
    case "cover":
      if (seesThreat) {
        next.state = "peek";
        next.peeking = true;
        next.telegraph = 0.45;
        next.timer = 1.1 + Math.random() * 0.6;
      } else {
        next.state = team === "ally" ? "push" : Math.random() > 0.55 ? "flank" : "push";
        next.timer = 1.4;
      }
      break;
    case "peek":
      next.peeking = false;
      next.state = Math.random() > 0.5 ? "cover" : "engage";
      next.timer = 0.7;
      break;
    case "flank":
      next.state = "cover";
      next.timer = 0.5;
      break;
    case "push":
      next.state = seesThreat ? "engage" : "cover";
      next.timer = 0.8;
      break;
    case "engage":
      next.state = "cover";
      next.timer = 0.5;
      break;
    default: {
      const exhaustive: never = next.state;
      return exhaustive;
    }
  }
  return next;
}

export function calloutFor(
  kind: "contact" | "fire" | "node" | "flank" | "warden" | "smoke" | "drone" | "reload",
  detail: string,
): string {
  switch (kind) {
    case "contact":
      return `Contact ${detail}.`;
    case "fire":
      return "Taking fire.";
    case "node":
      return `${detail} contested.`;
    case "flank":
      return `Flank on ${detail}.`;
    case "warden":
      return "Spire guard is up. Hit the rotors.";
    case "smoke":
      return "Smoke out. Push the node.";
    case "drone":
      return `Drone at ${detail}.`;
    case "reload":
      return "Reloading.";
    default: {
      const exhaustive: never = kind;
      return exhaustive;
    }
  }
}

export function clockFace(dx: number, dz: number, yaw: number): string {
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  const forward = dx * fx + dz * fz;
  const right = dx * rx + dz * rz;
  const ang = Math.atan2(right, forward);
  const hour = ((Math.round((ang / (Math.PI * 2)) * 12) % 12) + 12) % 12 || 12;
  return `${hour} o'clock`;
}

export function compassWord(dx: number, dz: number): string {
  const ax = Math.abs(dx);
  const az = Math.abs(dz);
  if (ax > az) {
    return dx > 0 ? "east" : "west";
  }
  return dz > 0 ? "south" : "north";
}

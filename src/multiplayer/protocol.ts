export type SquadMode = "skirmish" | "ffa" | "hold" | "raid";
export type SquadTeam = "ally" | "rival";

export interface SquadPlayer {
  id: string;
  name: string;
  team: SquadTeam;
  ready: boolean;
  score: number;
  captures: number;
}

export interface SquadActor {
  id: string;
  name: string;
  team: SquadTeam;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  tagged: boolean;
  updatedAt: number;
}

export interface SquadHit {
  id: string;
  from: string;
  to: string;
  damage: number;
  at: number;
}

export interface SquadMatch {
  started: boolean;
  startedAt: number;
  actors: SquadActor[];
  hits: SquadHit[];
}

export interface SquadRoom {
  code: string;
  mode: SquadMode;
  hostId: string;
  players: SquadPlayer[];
  match: SquadMatch;
  updatedAt: number;
}

export function emptyMatch(): SquadMatch {
  return { started: false, startedAt: 0, actors: [], hits: [] };
}

export interface LeaderboardRow {
  callsign: string;
  captures: number;
  tags: number;
}

export const DEMO_LEADERBOARD: LeaderboardRow[] = [
  { callsign: "SOHO-ROOK", captures: 18, tags: 64 },
  { callsign: "MESA-LINE", captures: 15, tags: 51 },
  { callsign: "NIGHT-BUS", captures: 12, tags: 47 },
  { callsign: "PIKE-WEST", captures: 9, tags: 33 },
  { callsign: "FIELD-OP", captures: 4, tags: 12 },
];

const ROOM_KEY = "signal-district-squads";
const CHANNEL = "signal-district-squads";

export function makeRoomCode(): string {
  const n = 10 + Math.floor(Math.random() * 89);
  return `SOHO-${n}`;
}

export function inviteLink(code: string): string {
  const url = new URL(window.location.href);
  url.searchParams.set("squad", code);
  return url.toString();
}

function readLocalRooms(): Record<string, SquadRoom> {
  try {
    return JSON.parse(localStorage.getItem(ROOM_KEY) ?? "{}") as Record<string, SquadRoom>;
  } catch {
    return {};
  }
}

function writeLocalRooms(rooms: Record<string, SquadRoom>): void {
  localStorage.setItem(ROOM_KEY, JSON.stringify(rooms));
}

export class SquadClient {
  readonly playerId: string;
  transport: "LIVE ROOM" | "DEMO / LOCAL SYNC" = "DEMO / LOCAL SYNC";
  private channel: BroadcastChannel | null = null;
  private listeners = new Set<(room: SquadRoom | null) => void>();
  private poll: number | null = null;
  room: SquadRoom | null = null;

  constructor() {
    this.playerId = sessionStorage.getItem("signal-squad-player") ?? crypto.randomUUID();
    sessionStorage.setItem("signal-squad-player", this.playerId);
    try {
      this.channel = new BroadcastChannel(CHANNEL);
      this.channel.onmessage = (event: MessageEvent<SquadRoom>) => {
        if (this.room && event.data?.code === this.room.code) {
          this.room = event.data;
          this.emit();
        }
      };
    } catch {
      this.channel = null;
    }
    window.addEventListener("storage", (event) => {
      if (event.key !== ROOM_KEY || !this.room) return;
      const next = readLocalRooms()[this.room.code];
      if (next) {
        this.room = next;
        this.emit();
      }
    });
  }

  onRoom(listener: (room: SquadRoom | null) => void): () => void {
    this.listeners.add(listener);
    listener(this.room);
    return () => this.listeners.delete(listener);
  }

  async create(name: string, mode: SquadMode, team: SquadTeam): Promise<SquadRoom> {
    const code = makeRoomCode();
    const player: SquadPlayer = { id: this.playerId, name, team, ready: false, score: 0, captures: 0 };
    const remote = await this.api("/api/squads", { method: "POST", body: { code, mode, player } });
    if (remote) {
      this.transport = "LIVE ROOM";
      this.attach(remote);
      return remote;
    }
    this.transport = "DEMO / LOCAL SYNC";
    const room: SquadRoom = { code, mode, hostId: this.playerId, players: [player], match: emptyMatch(), updatedAt: Date.now() };
    this.saveLocal(room);
    this.attach(room);
    return room;
  }

  async join(code: string, name: string, team: SquadTeam): Promise<SquadRoom> {
    const normalized = code.trim().toUpperCase();
    const player: SquadPlayer = { id: this.playerId, name, team, ready: false, score: 0, captures: 0 };
    const remote = await this.api(`/api/squads/${encodeURIComponent(normalized)}/join`, { method: "POST", body: { player } });
    if (remote) {
      this.transport = "LIVE ROOM";
      this.attach(remote);
      return remote;
    }
    const rooms = readLocalRooms();
    const room = rooms[normalized];
    if (!room) throw new Error("Room not found");
    const joining = { ...player };
    if (room.mode === "skirmish" || room.mode === "ffa") {
      const allies = room.players.filter((item) => item.id !== joining.id && item.team === "ally").length;
      const rivals = room.players.filter((item) => item.id !== joining.id && item.team === "rival").length;
      if (joining.team !== "rival" && allies > rivals) joining.team = "rival";
    }
    room.players = [...room.players.filter((item) => item.id !== joining.id), joining];
    room.updatedAt = Date.now();
    this.transport = "DEMO / LOCAL SYNC";
    this.saveLocal(room);
    this.attach(room);
    return room;
  }

  async setReady(ready: boolean): Promise<void> {
    if (!this.room) return;
    const remote = await this.api(`/api/squads/${encodeURIComponent(this.room.code)}/ready`, {
      method: "POST",
      body: { playerId: this.playerId, ready },
    });
    if (remote) {
      this.room = remote;
      this.emit();
      return;
    }
    const room = readLocalRooms()[this.room.code] ?? this.room;
    room.players = room.players.map((player) => (player.id === this.playerId ? { ...player, ready } : player));
    room.updatedAt = Date.now();
    this.saveLocal(room);
    this.room = room;
    this.emit();
  }

  async startMatch(): Promise<SquadRoom | null> {
    if (!this.room) return null;
    const remote = await this.api(`/api/squads/${encodeURIComponent(this.room.code)}/start`, {
      method: "POST",
      body: { playerId: this.playerId },
    });
    if (remote) {
      this.room = remote;
      this.emit();
      return remote;
    }
    const room = readLocalRooms()[this.room.code] ?? this.room;
    room.match = { started: true, startedAt: Date.now(), actors: room.match?.actors ?? [], hits: [] };
    room.updatedAt = Date.now();
    this.saveLocal(room);
    this.room = room;
    this.emit();
    return room;
  }

  async pushPose(pose: Omit<SquadActor, "updatedAt">): Promise<void> {
    if (!this.room?.match?.started) return;
    const remote = await this.api(`/api/squads/${encodeURIComponent(this.room.code)}/pose`, {
      method: "POST",
      body: { actor: { ...pose, id: this.playerId, updatedAt: Date.now() } },
    });
    if (remote) {
      this.room = remote;
      this.emit();
      return;
    }
    const room = readLocalRooms()[this.room.code] ?? this.room;
    const match = room.match ?? emptyMatch();
    const actor = { ...pose, id: this.playerId, updatedAt: Date.now() };
    match.actors = [...match.actors.filter((item) => item.id !== actor.id), actor];
    room.match = match;
    room.updatedAt = Date.now();
    this.saveLocal(room);
    this.room = room;
    this.emit();
  }

  async reportHit(to: string, damage: number): Promise<void> {
    if (!this.room?.match?.started) return;
    const hit: SquadHit = { id: crypto.randomUUID(), from: this.playerId, to, damage, at: Date.now() };
    const remote = await this.api(`/api/squads/${encodeURIComponent(this.room.code)}/hit`, {
      method: "POST",
      body: { hit },
    });
    if (remote) {
      this.room = remote;
      this.emit();
      return;
    }
    const room = readLocalRooms()[this.room.code] ?? this.room;
    const match = room.match ?? emptyMatch();
    match.hits = [...match.hits, hit].slice(-40);
    room.match = match;
    room.updatedAt = Date.now();
    this.saveLocal(room);
    this.room = room;
    this.emit();
  }

  remotes(): SquadActor[] {
    return (this.room?.match?.actors ?? []).filter((actor) => actor.id !== this.playerId);
  }

  hits(): SquadHit[] {
    return this.room?.match?.hits ?? [];
  }

  async report(score: number, captures: number): Promise<void> {
    if (!this.room) return;
    const remote = await this.api(`/api/squads/${encodeURIComponent(this.room.code)}/score`, {
      method: "POST",
      body: { playerId: this.playerId, score, captures },
    });
    if (remote) {
      this.room = remote;
      this.emit();
      return;
    }
    const room = readLocalRooms()[this.room.code] ?? this.room;
    room.players = room.players.map((player) => (player.id === this.playerId ? { ...player, score, captures } : player));
    room.updatedAt = Date.now();
    this.saveLocal(room);
    this.room = room;
    this.emit();
  }

  dispose(): void {
    if (this.poll) window.clearInterval(this.poll);
    this.channel?.close();
  }

  private attach(room: SquadRoom): void {
    this.room = room;
    this.emit();
    if (this.poll) window.clearInterval(this.poll);
    this.poll = window.setInterval(() => {
      void this.refresh();
    }, 500);
  }

  private async refresh(): Promise<void> {
    if (!this.room) return;
    const remote = await this.api(`/api/squads/${encodeURIComponent(this.room.code)}`, { method: "GET" });
    if (remote) {
      this.transport = "LIVE ROOM";
      this.room = remote;
      this.emit();
      return;
    }
    const local = readLocalRooms()[this.room.code];
    if (local) {
      this.room = { ...local, match: local.match ?? emptyMatch() };
      this.emit();
    }
  }

  private saveLocal(room: SquadRoom): void {
    const rooms = readLocalRooms();
    rooms[room.code] = room;
    writeLocalRooms(rooms);
    this.channel?.postMessage(room);
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.room);
  }

  private async api(path: string, init: { method: string; body?: unknown }): Promise<SquadRoom | null> {
    try {
      const response = await fetch(path, {
        method: init.method,
        headers: init.body ? { "Content-Type": "application/json" } : undefined,
        body: init.body ? JSON.stringify(init.body) : undefined,
      });
      if (!response.ok) return null;
      const data = (await response.json()) as SquadRoom;
      if (!data?.code || !Array.isArray(data.players)) return null;
      return { ...data, match: data.match ?? emptyMatch() };
    } catch {
      return null;
    }
  }
}

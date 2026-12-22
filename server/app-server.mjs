/**
 * Local production server: static dist + Pi payment stubs + Sandbox embed headers.
 * Does not send X-Frame-Options.
 */

import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { applyPiHeaders, handlePiApi, readBody } from "./pi-api.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "dist");
const PORT = Number(process.env.PORT ?? 4173);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".ico": "image/x-icon",
};

const rooms = new Map();

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function emptyMatch() {
  return { started: false, startedAt: 0, actors: [], hits: [] };
}

function publicRoom(room) {
  const match = room.match ?? emptyMatch();
  const cutoff = Date.now() - 8000;
  return {
    code: room.code,
    mode: room.mode,
    hostId: room.hostId,
    players: room.players,
    match: {
      started: Boolean(match.started),
      startedAt: match.startedAt ?? 0,
      actors: match.actors ?? [],
      hits: (match.hits ?? []).filter((hit) => hit.at >= cutoff),
    },
    updatedAt: room.updatedAt,
  };
}

async function handleSquads(url, method, req, res) {
  const body = method === "GET" ? {} : await readBody(req);
  if (method === "POST" && url.pathname === "/api/squads") {
    const code = String(body.code ?? "").toUpperCase();
    const player = body.player;
    if (!/^SOHO-\d{2}$/.test(code) || !player?.id) {
      sendJson(res, 400, { ok: false, error: "Invalid room" });
      return true;
    }
    const room = {
      code,
      mode: body.mode === "raid" || body.mode === "ffa" || body.mode === "hold" ? body.mode : "skirmish",
      hostId: player.id,
      players: [player],
      match: emptyMatch(),
      updatedAt: Date.now(),
    };
    rooms.set(code, room);
    sendJson(res, 200, publicRoom(room));
    return true;
  }
  const match = url.pathname.match(/^\/api\/squads\/([^/]+)(?:\/(join|ready|score|start|pose|hit))?$/);
  if (!match) return false;
  const code = decodeURIComponent(match[1]).toUpperCase();
  const room = rooms.get(code);
  if (method === "GET" && !match[2]) {
    if (!room) {
      sendJson(res, 404, { ok: false, error: "Room not found" });
      return true;
    }
    sendJson(res, 200, publicRoom(room));
    return true;
  }
  if (!room) {
    sendJson(res, 404, { ok: false, error: "Room not found" });
    return true;
  }
  if (method === "POST" && match[2] === "join") {
    const player = body.player;
    if (!player?.id) {
      sendJson(res, 400, { ok: false, error: "Missing player" });
      return true;
    }
    const joining = { ...player };
    if (room.mode === "skirmish" || room.mode === "ffa") {
      const allies = room.players.filter((item) => item.id !== joining.id && item.team === "ally").length;
      const rivals = room.players.filter((item) => item.id !== joining.id && item.team === "rival").length;
      if (joining.team !== "rival" && allies > rivals) joining.team = "rival";
    }
    room.players = [...room.players.filter((item) => item.id !== joining.id), joining];
    room.updatedAt = Date.now();
    sendJson(res, 200, publicRoom(room));
    return true;
  }
  if (method === "POST" && match[2] === "ready") {
    room.players = room.players.map((player) => (player.id === body.playerId ? { ...player, ready: Boolean(body.ready) } : player));
    room.updatedAt = Date.now();
    sendJson(res, 200, publicRoom(room));
    return true;
  }
  if (method === "POST" && match[2] === "score") {
    room.players = room.players.map((player) =>
      player.id === body.playerId ? { ...player, score: Number(body.score) || 0, captures: Number(body.captures) || 0 } : player,
    );
    room.updatedAt = Date.now();
    sendJson(res, 200, publicRoom(room));
    return true;
  }
  if (method === "POST" && match[2] === "start") {
    room.match = { started: true, startedAt: Date.now(), actors: room.match?.actors ?? [], hits: [] };
    room.updatedAt = Date.now();
    sendJson(res, 200, publicRoom(room));
    return true;
  }
  if (method === "POST" && match[2] === "pose") {
    const actor = body.actor;
    if (!actor?.id) {
      sendJson(res, 400, { ok: false, error: "Missing actor" });
      return true;
    }
    room.match = room.match ?? emptyMatch();
    room.match.started = true;
    room.match.actors = [...(room.match.actors ?? []).filter((item) => item.id !== actor.id), actor];
    room.updatedAt = Date.now();
    sendJson(res, 200, publicRoom(room));
    return true;
  }
  if (method === "POST" && match[2] === "hit") {
    const hit = body.hit;
    if (!hit?.id || !hit?.to) {
      sendJson(res, 400, { ok: false, error: "Missing hit" });
      return true;
    }
    room.match = room.match ?? emptyMatch();
    room.match.hits = [...(room.match.hits ?? []), hit].slice(-40);
    room.updatedAt = Date.now();
    sendJson(res, 200, publicRoom(room));
    return true;
  }
  return false;
}

function sendFile(res, filePath) {
  const ext = path.extname(filePath);
  res.writeHead(200, { "Content-Type": TYPES[ext] ?? "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  applyPiHeaders(res);
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  if (url.pathname.startsWith("/api/pi/")) {
    const body = req.method === "POST" ? await readBody(req) : {};
    await handlePiApi(url.pathname, req.method ?? "GET", body, res);
    return;
  }
  if (url.pathname.startsWith("/api/squads")) {
    const handled = await handleSquads(url, req.method ?? "GET", req, res);
    if (handled) return;
    sendJson(res, 404, { ok: false, error: "Not found" });
    return;
  }

  let rel = decodeURIComponent(url.pathname);
  if (rel === "/") rel = "/index.html";
  const filePath = path.normalize(path.join(root, rel));
  if (!filePath.startsWith(root)) {
    res.writeHead(403);
    res.end("forbidden");
    return;
  }
  if (rel === "/validation-key.txt") {
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      sendFile(res, filePath);
      return;
    }
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("validation-key.txt is not deployed yet");
    return;
  }
  if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
    sendFile(res, filePath);
    return;
  }
  const spa = path.join(root, "index.html");
  if (fs.existsSync(spa)) {
    sendFile(res, spa);
    return;
  }
  res.writeHead(404);
  res.end("not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Signal District listening on http://127.0.0.1:${PORT}`);
});

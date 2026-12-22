/**
 * Signal District Pi payment backend stub.
 *
 * Live U2A payments require:
 * 1. A Pi Developer Console app
 * 2. The app wallet configured in that console (API key alone is not enough)
 * 3. Server-only PI_NETWORK_API_KEY
 *
 * Never put PI_NETWORK_API_KEY in client code, Vite env prefixes, or git.
 * If the key is unset, this stub returns 503 and the game stays in Demo / Guest checkout.
 */

import http from "node:http";
import { applyPiHeaders, handlePiApi, readBody } from "./pi-api.mjs";

const PORT = Number(process.env.PORT ?? 8787);

const server = http.createServer(async (req, res) => {
  applyPiHeaders(res);
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  const body = await readBody(req);
  const handled = await handlePiApi(url.pathname, req.method ?? "GET", body, res);
  if (!handled) {
    res.writeHead(404, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Pi payment stub listening on http://127.0.0.1:${PORT}`);
});

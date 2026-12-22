const API_KEY = process.env.PI_NETWORK_API_KEY ?? "";

const TILE_HOSTS = [
  "https://a.basemaps.cartocdn.com",
  "https://b.basemaps.cartocdn.com",
  "https://c.basemaps.cartocdn.com",
  "https://d.basemaps.cartocdn.com",
  "https://tile.openstreetmap.org",
  "https://a.tile.openstreetmap.org",
  "https://b.tile.openstreetmap.org",
  "https://c.tile.openstreetmap.org",
  "https://server.arcgisonline.com",
].join(" ");

export const PI_CSP = [
  "default-src 'self'",
  "script-src 'self' https://sdk.minepi.com",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${TILE_HOSTS}`,
  "font-src 'self' data:",
  "media-src 'self' blob: mediastream:",
  `connect-src 'self' blob: https://socialchain.app https://sdk.minepi.com https://api.minepi.com ${TILE_HOSTS}`,
  "worker-src 'self' blob:",
  "frame-ancestors 'self' https://*.pinet.com https://*.minepi.com",
].join("; ");

export function applyPiHeaders(res) {
  res.setHeader("Content-Security-Policy", PI_CSP);
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

export async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return {};
  }
}

async function piFetch(path, options = {}) {
  const res = await fetch(`https://api.minepi.com/v2${path}`, {
    ...options,
    headers: {
      Authorization: `Key ${API_KEY}`,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  return { ok: res.ok, status: res.status, json };
}

export async function handlePiApi(pathname, method, body, res) {
  if (!API_KEY) {
    res.writeHead(503, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        ok: false,
        demo: true,
        error: "PI_NETWORK_API_KEY is not set. Demo / Guest Mode stays active. Live U2A also requires the app wallet in Pi Developers.",
      }),
    );
    return;
  }

  if (method === "POST" && pathname === "/api/pi/approve") {
    const result = await piFetch(`/payments/${body.paymentId}/approve`, { method: "POST" });
    res.writeHead(result.status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(result.json));
    return;
  }

  if (method === "POST" && pathname === "/api/pi/complete") {
    const result = await piFetch(`/payments/${body.paymentId}/complete`, {
      method: "POST",
      body: JSON.stringify({ txid: body.txid }),
    });
    res.writeHead(result.status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(result.json));
    return;
  }

  if (method === "POST" && pathname === "/api/pi/incomplete") {
    const result = await piFetch("/payments/incomplete_server_payments");
    res.writeHead(result.status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(result.json));
    return;
  }

  if (method === "GET" && pathname === "/api/pi/me") {
    res.writeHead(501, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: false, error: "Access-token verification stub. Validate with the Platform API before trusting a username." }));
    return;
  }

  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: false, error: "Not found" }));
}

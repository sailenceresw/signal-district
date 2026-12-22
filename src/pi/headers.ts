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
  `connect-src 'self' https://socialchain.app https://sdk.minepi.com https://api.minepi.com ${TILE_HOSTS}`,
  "worker-src 'self' blob:",
  "frame-ancestors 'self' https://*.pinet.com https://*.minepi.com",
].join("; ");

export const PI_EMBED_HEADERS: Record<string, string> = {
  "Content-Security-Policy": PI_CSP,
};

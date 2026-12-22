export interface GpsFix {
  lat: number;
  lon: number;
  accuracy: number;
}

export interface GpsSession {
  origin: GpsFix | null;
  last: GpsFix | null;
  watchId: number | null;
  error: string | null;
}

const METERS_PER_DEG_LAT = 111320;

export function createGpsSession(): GpsSession {
  return { origin: null, last: null, watchId: null, error: null };
}

export function startGps(session: GpsSession, onFix: (fix: GpsFix) => void): void {
  if (!navigator.geolocation) {
    session.error = "GPS unavailable on this device";
    return;
  }
  session.watchId = navigator.geolocation.watchPosition(
    (pos) => {
      const fix: GpsFix = {
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      };
      if (!session.origin) {
        session.origin = fix;
      }
      session.last = fix;
      session.error = null;
      onFix(fix);
    },
    (err) => {
      session.error = err.message;
    },
    { enableHighAccuracy: true, maximumAge: 800, timeout: 8000 },
  );
}

export function stopGps(session: GpsSession): void {
  if (session.watchId !== null) {
    navigator.geolocation.clearWatch(session.watchId);
    session.watchId = null;
  }
}

export function offsetMeters(origin: GpsFix, fix: GpsFix): { x: number; z: number } {
  const dLat = fix.lat - origin.lat;
  const dLon = fix.lon - origin.lon;
  const metersPerDegLon = METERS_PER_DEG_LAT * Math.cos((origin.lat * Math.PI) / 180);
  return {
    x: dLon * metersPerDegLon,
    z: -dLat * METERS_PER_DEG_LAT,
  };
}

export function bearingDegrees(fromX: number, fromZ: number, toX: number, toZ: number): number {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const deg = (Math.atan2(dx, -dz) * 180) / Math.PI;
  return (deg + 360) % 360;
}

export function distanceMeters(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

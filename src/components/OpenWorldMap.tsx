import { useEffect, useMemo, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CITIES, DEFAULT_CITY, type CityPreset } from "../map/cities";
import { encountersFor, haversineMeters, patrolOffset } from "../map/encounters";
import { loadMapProgress } from "../game/persist";
import type { BattleMode, EncounterSpec } from "../game/types";

interface Props {
  onEngage: (encounter: EncounterSpec, mode: BattleMode) => void;
  onClose: () => void;
  onSquads: () => void;
}

interface PlayerFix {
  lat: number;
  lng: number;
  accuracy: number | null;
  source: "gps" | "scout";
}

export function OpenWorldMap({ onEngage, onClose, onSquads }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const [city, setCity] = useState<CityPreset>(DEFAULT_CITY);
  const [fix, setFix] = useState<PlayerFix>({
    lat: DEFAULT_CITY.lat,
    lng: DEFAULT_CITY.lng,
    accuracy: null,
    source: "scout",
  });
  const [gpsNote, setGpsNote] = useState("Scout Mode · Central London / Soho");
  const [clickScout, setClickScout] = useState(false);
  const [selected, setSelected] = useState<EncounterSpec | null>(null);
  const [allied, setAllied] = useState<string[]>(() => loadMapProgress().allied);
  const [tilesOk, setTilesOk] = useState(false);
  const encounters = useMemo(() => encountersFor(city), [city]);

  useEffect(() => {
    setAllied(loadMapProgress().allied);
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) {
      setGpsNote("GPS unavailable · Scout Mode on Soho");
      return;
    }
    const watch = navigator.geolocation.watchPosition(
      (pos) => {
        setFix({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          source: "gps",
        });
        setCity((current) => ({ ...current, lat: pos.coords.latitude, lng: pos.coords.longitude }));
        setGpsNote(`Live GPS ±${pos.coords.accuracy.toFixed(0)}m`);
      },
      () => {
        setGpsNote("GPS denied or unavailable · Scout Mode");
      },
      { enableHighAccuracy: true, maximumAge: 1500, timeout: 8000 },
    );
    return () => navigator.geolocation.clearWatch(watch);
  }, []);

  useEffect(() => {
    if (!hostRef.current || mapRef.current) return;
    const map = L.map(hostRef.current, { zoomControl: false, attributionControl: true }).setView(
      [fix.lat, fix.lng],
      16,
    );
    const osm = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    });
    const darkBase = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri",
        maxZoom: 19,
        maxNativeZoom: 16,
      },
    );
    const darkLabels = L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
      {
        attribution: "Tiles &copy; Esri",
        maxZoom: 19,
        maxNativeZoom: 16,
      },
    );
    const tiles = L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
      attribution: "&copy; OpenStreetMap contributors &copy; CARTO",
      subdomains: "abcd",
      maxZoom: 20,
    });
    let tileSource: "carto" | "dark" | "osm" = "carto";
    const useOsm = (): void => {
      if (tileSource === "osm") return;
      tileSource = "osm";
      map.removeLayer(tiles);
      map.removeLayer(darkBase);
      map.removeLayer(darkLabels);
      osm.on("load", () => setTilesOk(true));
      osm.addTo(map);
    };
    const useDark = (): void => {
      if (tileSource !== "carto") return;
      tileSource = "dark";
      map.removeLayer(tiles);
      darkBase.on("load", () => setTilesOk(true));
      darkBase.on("tileerror", useOsm);
      darkBase.addTo(map);
      darkLabels.addTo(map);
    };
    tiles.on("load", () => setTilesOk(true));
    tiles.on("tileerror", useDark);
    tiles.addTo(map);
    void fetch("https://a.basemaps.cartocdn.com/dark_all/15/16368/10904.png")
      .then((response) => response.blob())
      .then((blob) => {
        if (blob.size < 4000) useDark();
      })
      .catch(() => useDark());
    L.control.zoom({ position: "bottomright" }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    mapRef.current?.setView([fix.lat, fix.lng], mapRef.current.getZoom() || 16);
  }, [fix.lat, fix.lng]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const onClick = (event: L.LeafletMouseEvent): void => {
      if (!clickScout) return;
      setFix({ lat: event.latlng.lat, lng: event.latlng.lng, accuracy: null, source: "scout" });
      setGpsNote("Click-to-scout · encounters re-anchored nearby");
      setCity((current) => ({ ...current, lat: event.latlng.lat, lng: event.latlng.lng }));
    };
    map.on("click", onClick);
    return () => {
      map.off("click", onClick);
    };
  }, [clickScout]);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();
    L.circleMarker([fix.lat, fix.lng], {
      radius: 8,
      color: "#f4efe6",
      fillColor: "#d97832",
      fillOpacity: 1,
      weight: 2,
    })
      .bindTooltip("You")
      .addTo(group);

    const movers: Array<{ marker: L.Marker; encounter: EncounterSpec }> = [];
    for (const encounter of encounters) {
      const owned = allied.includes(encounter.id);
      const color = owned ? "#3ee0f0" : encounter.sponsor ? "#7aa0bf" : "#f0a24a";
      if (encounter.kind === "node" || encounter.kind === "sponsor" || encounter.kind === "boss") {
        L.circle([encounter.lat, encounter.lng], {
          radius: encounter.kind === "boss" ? 48 : 26,
          color,
          weight: 2,
          fillOpacity: 0.12,
          className: "pulse-ring",
        }).addTo(group);
      }
      const marker = L.marker([encounter.lat, encounter.lng], {
        icon: L.divIcon({
          className: `map-pin ${encounter.kind}${owned ? " allied" : ""}`,
          html: `<span>${pinLabel(encounter, owned)}</span>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
      });
      marker.on("click", () => setSelected(encounter));
      marker.addTo(group);
      if (encounter.kind === "patrol" || encounter.kind === "drones") {
        movers.push({ marker, encounter });
      }
    }

    let raf = 0;
    const tick = (): void => {
      const t = performance.now() / 1000;
      for (const mover of movers) {
        const drift = patrolOffset(t, mover.encounter.lat * 10);
        const lat = mover.encounter.lat + drift.north / 111320;
        const lng = mover.encounter.lng + drift.east / (111320 * Math.cos((mover.encounter.lat * Math.PI) / 180));
        mover.marker.setLatLng([lat, lng]);
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [allied, encounters, fix.lat, fix.lng]);

  const switchCity = (next: CityPreset): void => {
    setCity(next);
    setFix({ lat: next.lat, lng: next.lng, accuracy: null, source: "scout" });
    setGpsNote(`Scout Mode · ${next.name}`);
    setSelected(null);
  };

  const distance = selected ? haversineMeters(fix.lat, fix.lng, selected.lat, selected.lng) : 0;

  return (
    <div className="map-layer" data-testid="open-world-map">
      <div ref={hostRef} className="map-canvas" data-testid="leaflet-map" />
      <div className="map-top frost">
        <div>
          <strong>Open-World Battle Map</strong>
          <p data-testid="gps-status">
            {gpsNote}
            {tilesOk ? " · street tiles live" : " · loading street tiles"}
          </p>
        </div>
        <div className="map-top-actions">
          <span className="live-squads" data-testid="live-squads">LIVE SQUADS</span>
          <button type="button" data-testid="map-squads" onClick={onSquads}>
            Squads
          </button>
          <button type="button" onClick={onClose} data-testid="map-close">
            Lobby
          </button>
        </div>
      </div>
      <div className="map-tools frost">
        <label>
          City
          <select
            data-testid="city-switcher"
            value={city.id}
            onChange={(event) => {
              const next = CITIES.find((item) => item.id === event.target.value) ?? DEFAULT_CITY;
              switchCity(next);
            }}
          >
            {CITIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" data-testid="scout-soho" onClick={() => switchCity(DEFAULT_CITY)}>
          Scout Soho
        </button>
        <button
          type="button"
          data-testid="click-scout"
          className={clickScout ? "active" : ""}
          onClick={() => setClickScout((value) => !value)}
        >
          {clickScout ? "Click map to scout: on" : "Click map to scout"}
        </button>
      </div>
      {selected ? (
        <div className="engage-sheet frost" data-testid="engage-sheet">
          <p className="eyebrow">{selected.sponsor ? "Demo Sponsor" : selected.kind}</p>
          <h2>{selected.name}</h2>
          <p>
            {Math.round(distance)} m · Threat {selected.threat}
            {allied.includes(selected.id) ? " · Allied control" : ""}
          </p>
          <p>{selected.defenders}</p>
          <p>{selected.reward}</p>
          <button
            type="button"
            className="hero-primary"
            data-testid="engage-regular"
            onClick={() => onEngage(selected, "skirmish")}
          >
            ENGAGE REGULAR MODE
          </button>
          <button
            type="button"
            className="hero-secondary"
            data-testid="engage-ar"
            onClick={() => onEngage(selected, "ar")}
          >
            ENGAGE LIVE CAMERA AR
          </button>
        </div>
      ) : (
        <div className="engage-sheet frost hint" data-testid="map-hint">
          Tap a Relay Node, rival patrol, supply drop, sponsor pin, or the District Commander.
        </div>
      )}
    </div>
  );
}

function pinLabel(encounter: EncounterSpec, owned: boolean): string {
  if (owned) return "A";
  switch (encounter.kind) {
    case "node":
      return "N";
    case "patrol":
      return "R";
    case "drones":
      return "D";
    case "supply":
      return "S";
    case "ammo":
      return "A";
    case "boss":
      return "W";
    case "sponsor":
      return "★";
    default: {
      const exhaustive: never = encounter.kind;
      return exhaustive;
    }
  }
}

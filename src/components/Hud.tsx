import { useEffect, useState, type PointerEvent } from "react";
import type { HudSnapshot } from "../game/types";
import { portraitForSpeaker } from "../world/v32";

interface Props {
  hud: HudSnapshot;
  onMute: () => void;
  onReload: () => void;
  onSmoke: () => void;
  onEmp: () => void;
  onRecon: () => void;
  onAds: (ads: boolean) => void;
  onFire: (held: boolean) => void;
  onMap: () => void;
  onExit: () => void;
  onStick: (x: number, y: number) => void;
  onRetryCamera: () => void;
  onToggleCamera: () => void;
  onRecenter: () => void;
  onPlayRegular: () => void;
  onPractice: (on: boolean) => void;
  onSlot: (slot: "primary" | "secondary" | "sidearm") => void;
  onSidearm: () => void;
}

function clampBlip(value: number): number {
  return Math.max(6, Math.min(94, value));
}

export function Hud({
  hud,
  onMute,
  onReload,
  onSmoke,
  onEmp,
  onRecon,
  onAds,
  onFire,
  onMap,
  onExit,
  onStick,
  onRetryCamera,
  onToggleCamera,
  onRecenter,
  onPlayRegular,
  onPractice,
  onSlot,
  onSidearm,
}: Props) {
  const radio = hud.radio[hud.radio.length - 1] ?? "";
  const speaker = radio.includes(" · ") ? radio.split(" · ")[0] : "RELAY";
  const line = radio.includes(" · ") ? radio.split(" · ").slice(1).join(" · ") : radio;
  const amber = speaker === "HALCYON";
  const [radioVisible, setRadioVisible] = useState(true);
  const [rotateHint, setRotateHint] = useState(true);

  useEffect(() => {
    if (!radio) return;
    setRadioVisible(true);
    const timer = window.setTimeout(() => setRadioVisible(false), 4200);
    return () => window.clearTimeout(timer);
  }, [radio]);

  return (
    <div className="hud" data-testid="hud">
      <div className="hud-top">
        <div className="objective-pill frost">
          <strong>{hud.encounterName || hud.chapterTitle}</strong>
        </div>
        <div className="hud-top-actions">
          <button type="button" className="icon-btn" onClick={onMap} data-testid="gps-toggle" aria-label="Map" title="Map">
            Map
          </button>
          <button type="button" className="icon-btn" onClick={onMute} data-testid="mute-toggle" aria-label="Mute" title="Mute">
            {hud.muted ? "Unmute" : "Mute"}
          </button>
          <button type="button" className="icon-btn" onClick={onExit} data-testid="exit-match" aria-label="Lobby" title="Lobby">
            Lobby
          </button>
        </div>
      </div>

      <div className="status-row">
        {hud.cameraStatus && hud.cameraStatus !== "REGULAR MODE" ? (
          <div className="camera-pill frost" data-testid="camera-status">
            {hud.cameraStatus}
          </div>
        ) : null}
        {hud.squadLabel ? (
          <div className="camera-pill frost" data-testid="squad-label">
            Squad {hud.squadLabel}
          </div>
        ) : null}
        {hud.mode === "ar" ? (
          <div className="ar-tools">
            <button type="button" onClick={onRetryCamera} data-testid="retry-camera">
              Retry cam
            </button>
            <button type="button" onClick={onToggleCamera} data-testid="toggle-camera">
              Flip cam
            </button>
            <button type="button" onClick={onRecenter} data-testid="recenter-gyro">
              Recenter
            </button>
          </div>
        ) : null}
      </div>

      {hud.toast ? (
        <div className="hud-toast frost" data-testid="hud-toast">
          {hud.toast}
        </div>
      ) : null}

      {hud.cameraBlocked ? (
        <div className="camera-gate frost" data-testid="camera-gate">
          <h2>Real camera required</h2>
          <p>
            Live Camera AR shows your device camera. This browser did not open a camera, so the match is paused
            instead of showing a stand-in street photo.
          </p>
          <button type="button" data-testid="gate-retry-camera" onClick={onRetryCamera}>
            Retry camera
          </button>
          <button type="button" className="hero-primary" data-testid="gate-regular" onClick={onPlayRegular}>
            Play Regular Mode
          </button>
          <button type="button" data-testid="practice-preview" onClick={() => onPractice(true)}>
            Camera-Off Practice Preview
          </button>
        </div>
      ) : null}

      {hud.practicePreview ? (
        <div className="practice-banner frost" data-testid="practice-banner">
          CAMERA-OFF PRACTICE PREVIEW · not a live camera view
        </div>
      ) : null}

      {radio && radioVisible ? (
        <div className={`radio frost ${amber ? "amber" : "cyan"}`} data-testid="radio-log">
          <img className="radio-portrait" src={portraitForSpeaker(speaker)} alt="" />
          <div>
            <strong>{speaker}</strong>
            <p>{line}</p>
          </div>
        </div>
      ) : null}

      <div className="crosshair" data-hit={hud.hitMarker ? "1" : "0"}>
        <span />
        {hud.damageDirs.map((dir, index) => (
          <i key={`${dir}-${index}`} className="dmg-dir" style={{ transform: `rotate(${dir}rad)` }} />
        ))}
      </div>

      <div className="minimap frost" data-testid="minimap">
        {hud.minimap.map((blip, index) => (
          <b
            key={`${blip.kind}-${index}`}
            className={`blip ${blip.kind}`}
            style={{
              left: `${clampBlip(((blip.x + 24) / 48) * 100)}%`,
              top: `${clampBlip(((blip.z + 24) / 48) * 100)}%`,
            }}
          />
        ))}
      </div>

      <div className="hud-bottom frost">
        <div className="bars">
          <label>
            HP
            <meter min={0} max={100} value={hud.health} />
          </label>
          <label>
            Armor
            <meter min={0} max={80} value={hud.shield} />
          </label>
          <label>
            Ammo
            <span data-testid="ammo-readout" className={hud.lowAmmo ? "low-ammo" : ""}>
              {hud.mag}/{hud.reserve}
            </span>
          </label>
        </div>
        <div className="weapon-hud" data-testid="weapon-hud">
          <strong>{hud.weaponName}</strong>
          <span data-testid="fire-mode">{hud.fireMode.toUpperCase()}</span>
          <span className="pass-badge" data-testid="pass-xp">
            Pass {hud.passXp} XP
          </span>
          {hud.reloading ? <span data-testid="reload-ring">RELOAD {Math.round(hud.reloadProgress * 100)}%</span> : null}
          {hud.lowAmmo && !hud.reloading ? <span className="reload-prompt">RELOAD</span> : null}
        </div>
        <div className="slot-row" data-testid="weapon-slots">
          {hud.slots.map((slot) => (
            <button key={slot.slot} type="button" className={slot.active ? "active" : ""} onClick={() => onSlot(slot.slot)}>
              {slot.slot === "primary" ? "1" : slot.slot === "secondary" ? "2" : "3"} {slot.name}
            </button>
          ))}
          <button type="button" data-testid="sidearm-swap" onClick={onSidearm}>
            Sidearm
          </button>
        </div>
        <div className="nodes" data-testid="node-status">
          {hud.encounterName ? <span>{hud.encounterName}</span> : null}
          <span>
            Lv {hud.passLevel}
          </span>
        </div>
      </div>

      <div className="desktop-recon frost" data-testid="recon-keybind">
        [Q] Recon
      </div>

      {hud.bossHp !== null && hud.bossMax !== null ? (
        <div className="boss frost" data-testid="boss-bar">
          District Commander
          <meter min={0} max={hud.bossMax} value={hud.bossHp} />
        </div>
      ) : null}

      {hud.prompt ? <div className="prompt frost">{hud.prompt}</div> : null}
      {hud.taggedOut ? (
        <div className="tagged frost">Tagged out — {hud.respawnIn.toFixed(1)}s</div>
      ) : null}
      {hud.squadLabel ? (
        <div className="scoreboard frost" data-testid="match-scoreboard">
          {hud.kills} tags · {hud.deaths} down
        </div>
      ) : null}
      {hud.victory ? (
        <div className="victory frost" data-testid="victory-banner">
          Allied control secured
        </div>
      ) : null}

      {rotateHint ? (
        <button type="button" className="rotate-hint frost" data-testid="rotate-hint" onClick={() => setRotateHint(false)}>
          Rotate for best combat
        </button>
      ) : null}

      <div className="touch-layer">
        <Joystick onChange={onStick} />
        <div className="touch-actions">
          <button type="button" onPointerDown={() => onAds(true)} onPointerUp={() => onAds(false)}>
            ADS
          </button>
          <button type="button" data-testid="fire-btn" onPointerDown={() => onFire(true)} onPointerUp={() => onFire(false)}>
            Fire
          </button>
          <button type="button" data-testid="reload-btn" onClick={onReload}>
            Reload
          </button>
          <button type="button" onClick={onSmoke}>
            Smoke {hud.smoke}
          </button>
          <button type="button" onClick={onEmp}>
            EMP {hud.emp}
          </button>
          <button type="button" data-testid="recon-btn" onClick={onRecon}>
            Recon
          </button>
        </div>
      </div>
    </div>
  );
}

function Joystick({ onChange }: { onChange: (x: number, y: number) => void }) {
  return (
    <div
      className="joystick"
      data-testid="joystick"
      onPointerDown={(event) => {
        const target = event.currentTarget;
        target.setPointerCapture(event.pointerId);
        move(event, target, onChange);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          move(event, event.currentTarget, onChange);
        }
      }}
      onPointerUp={() => onChange(0, 0)}
    >
      <i />
    </div>
  );
}

function move(
  event: PointerEvent<HTMLDivElement>,
  target: HTMLDivElement,
  onChange: (x: number, y: number) => void,
): void {
  const rect = target.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  const y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
  onChange(Math.max(-1, Math.min(1, x)), Math.max(-1, Math.min(1, y)));
}

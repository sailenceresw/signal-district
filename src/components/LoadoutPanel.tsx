import { useState } from "react";
import { ATTACHMENTS, WEAPON_ORDER, WEAPONS, isSidearmWeapon, type AttachmentSlot, type LoadoutState, type WeaponSlot } from "../game/types";
import { WEAPON_LORE } from "../data/story";

interface Props {
  loadout: LoadoutState;
  onChange: (loadout: LoadoutState) => void;
  onClose: () => void;
}

const SLOTS: AttachmentSlot[] = ["optic", "barrel", "core", "grip"];

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <label className="stat-bar">
      {label}
      <meter min={0} max={100} value={value} />
    </label>
  );
}

export function LoadoutPanel({ loadout, onChange, onClose }: Props) {
  const weapon = WEAPONS[loadout.weapon] ?? WEAPONS.viper;
  const [collapsed, setCollapsed] = useState(false);
  const [rotateHint, setRotateHint] = useState(true);
  const sidearmOk = isSidearmWeapon(weapon.id);
  const equip = (slot: WeaponSlot): void => {
    if (slot === "sidearm" && !sidearmOk) return;
    onChange({ ...loadout, [slot]: weapon.id, weapon: weapon.id });
  };
  return (
    <div className={`modal gunsmith-modal${collapsed ? " collapsed" : ""}`} data-testid="loadout-panel">
      {rotateHint ? (
        <button type="button" className="rotate-hint frost" data-testid="gunsmith-rotate-hint" onClick={() => setRotateHint(false)}>
          Rotate for best combat
        </button>
      ) : null}
      <div className="modal-card frost" data-testid="gunsmith-sheet">
        <header>
          <h2>Gunsmith</h2>
          <div className="hud-top-actions">
            <button type="button" className="gunsmith-toggle" data-testid="gunsmith-toggle" onClick={() => setCollapsed((value) => !value)}>
              {collapsed ? "Expand" : "Collapse"}
            </button>
            <button type="button" onClick={onClose}>
              Close
            </button>
          </div>
        </header>
        {collapsed ? null : (
          <>
            <p data-testid="weapon-lore">{WEAPON_LORE[weapon.id]}</p>
            <div className="weapon-row eight">
              {WEAPON_ORDER.map((id) => (
                <button
                  key={id}
                  type="button"
                  data-testid={`weapon-${id}`}
                  className={loadout.weapon === id ? "active" : ""}
                  onClick={() => onChange({ ...loadout, weapon: id })}
                >
                  <strong>{WEAPONS[id].name}</strong>
                  <span>{WEAPONS[id].role}</span>
                </button>
              ))}
            </div>
            <div className="stat-bars" data-testid="weapon-stats">
              <Stat label="Damage" value={Math.min(100, weapon.damage)} />
              <Stat label="Fire Rate" value={Math.min(100, Math.round(100 / weapon.fireInterval / 16))} />
              <Stat label="Mag" value={Math.min(100, weapon.magSize)} />
              <Stat label="Range" value={Math.min(100, Math.round(weapon.range / 1.6))} />
              <Stat label="Reload" value={Math.min(100, Math.round(weapon.reloadTime * 30))} />
            </div>
            <div className="equip-row">
              <button type="button" data-testid="equip-primary" onClick={() => equip("primary")}>
                Primary {loadout.primary === weapon.id ? "· equipped" : ""}
              </button>
              <button type="button" data-testid="equip-secondary" onClick={() => equip("secondary")}>
                Secondary {loadout.secondary === weapon.id ? "· equipped" : ""}
              </button>
              <button
                type="button"
                data-testid="equip-sidearm"
                disabled={!sidearmOk}
                title={sidearmOk ? "Equip Service Pistol as sidearm" : "Sidearm slot accepts Service Pistol only"}
                onClick={() => equip("sidearm")}
              >
                Sidearm {loadout.sidearm === weapon.id ? "· equipped" : ""}
              </button>
            </div>
            {!sidearmOk ? (
              <p className="sidearm-hint" data-testid="sidearm-hint">
                Sidearm slot accepts Service Pistol only. Rifles, SMGs, shotguns, snipers, and heavy weapons stay in Primary or Secondary.
              </p>
            ) : null}
            {SLOTS.map((slot) => (
              <label key={slot} className="slot">
                {slot}
                <select
                  data-testid={`attach-${slot}`}
                  value={loadout.attachments[slot]}
                  onChange={(event) =>
                    onChange({
                      ...loadout,
                      attachments: { ...loadout.attachments, [slot]: event.target.value },
                    })
                  }
                >
                  {ATTACHMENTS.filter((item) => item.slot === slot).map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </>
        )}
      </div>
    </div>
  );
}

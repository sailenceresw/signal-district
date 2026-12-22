import { ATTACHMENTS, WEAPON_ORDER, WEAPONS, type AttachmentSlot, type LoadoutState, type WeaponSlot } from "../game/types";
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
  const equip = (slot: WeaponSlot): void => {
    onChange({ ...loadout, [slot]: weapon.id, weapon: weapon.id });
  };
  return (
    <div className="modal gunsmith-modal" data-testid="loadout-panel">
      <div className="modal-card frost">
        <header>
          <h2>Gunsmith</h2>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </header>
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
          <button type="button" data-testid="equip-sidearm" onClick={() => equip("sidearm")}>
            Sidearm {loadout.sidearm === weapon.id ? "· equipped" : ""}
          </button>
        </div>
        {SLOTS.map((slot) => (
          <label key={slot} className="slot">
            {slot}
            <select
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
      </div>
    </div>
  );
}

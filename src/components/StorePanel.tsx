import { useState } from "react";
import { COSMETICS, type LoadoutState } from "../game/types";
import { grantSkin } from "../game/persist";
import { purchaseCosmetic } from "../pi/payments";

interface Props {
  loadout: LoadoutState;
  demoMode: boolean;
  passLevel: number;
  passXp: number;
  onChange: (loadout: LoadoutState) => void;
  onAuth: () => void;
  onClose: () => void;
}

const MERCH = [
  { id: "hoodie", name: "Signal District Operator Hoodie", blurb: "Heavyweight field hoodie with relay mark.", amount: 18 },
  { id: "cap", name: "Matte Tactical Cap", blurb: "Low-profile cap, embroidered district tab.", amount: 8 },
  { id: "patches", name: "Embroidered Relay Patch Set", blurb: "Three node patches for packs and jackets.", amount: 6 },
  { id: "stand", name: "Viper MK-I Collector Desk Stand", blurb: "Display stand for the pulse tagger silhouette.", amount: 12 },
];

type StoreTab = "cosmetics" | "merch" | "arena";

export function StorePanel({ loadout, demoMode, passLevel, passXp, onChange, onAuth, onClose }: Props) {
  const [tab, setTab] = useState<StoreTab>("cosmetics");
  const [policy, setPolicy] = useState(false);
  const [note, setNote] = useState(
    demoMode
      ? "Demo / Preview storefront. Cosmetics never change combat stats. Live Pi checkout stays off until wallet setup, a public HTTPS URL, and the server API key are ready."
      : "Pi U2A payments are cosmetic only. Functional gear is earned in the field.",
  );

  return (
    <div className="modal" data-testid="store-panel">
      <div className="modal-card frost store-card">
        <header>
          <h2>Operator Storefront</h2>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </header>
        <p className="demo-banner" data-testid="store-demo-banner">
          Demo / Preview · Pi-compliant · zero gambling · zero pay-to-win · zero loot boxes
        </p>
        <div className="store-tabs">
          <button type="button" className={tab === "cosmetics" ? "active" : ""} data-testid="tab-cosmetics" onClick={() => setTab("cosmetics")}>
            Digital Cosmetics
          </button>
          <button type="button" className={tab === "merch" ? "active" : ""} data-testid="tab-merch" onClick={() => setTab("merch")}>
            Field Gear & Merch
          </button>
          <button type="button" className={tab === "arena" ? "active" : ""} data-testid="tab-arena" onClick={() => setTab("arena")}>
            Arena & Sponsors
          </button>
        </div>
        <p>{note}</p>
        <button type="button" onClick={onAuth}>
          Pi Auth
        </button>

        {tab === "cosmetics" ? (
          <>
            <section data-testid="seasonal-pass">
              <h3>Seasonal Operator Pass</h3>
              <p>
                Cosmetic progression track earned by winning AR encounters. Level {passLevel} · {passXp} XP. No combat
                stats.
              </p>
            </section>
            <section data-testid="cosmetic-armory">
              <h3>Direct Cosmetic Armory</h3>
              <div className="store-grid">
                {COSMETICS.map((item) => (
                  <article key={item.id}>
                    <h3>{item.name}</h3>
                    <p>{item.blurb}</p>
                    <button
                      type="button"
                      onClick={() => {
                        void purchaseCosmetic(item, demoMode).then((result) => {
                          setNote(result.message);
                          if (!result.ok) return;
                          if (item.kind === "skin" && item.skin) {
                            onChange(grantSkin(loadout, item.skin));
                          } else if (item.kind === "badge") {
                            const callsign = window.prompt("Operator callsign", loadout.callsign) ?? loadout.callsign;
                            onChange({ ...loadout, callsign: callsign.slice(0, 16) });
                          } else if (item.kind === "pass") {
                            onChange({ ...loadout, founderPass: true });
                          }
                        });
                      }}
                    >
                      {demoMode ? `Demo · ${item.amount} Pi` : `${item.amount} Pi`}
                    </button>
                  </article>
                ))}
              </div>
            </section>
          </>
        ) : null}

        {tab === "merch" ? (
          <section data-testid="field-gear">
            <p className="demo-banner">Demo / Preview — checkout activates once Mainnet wallet is live</p>
            <div className="store-grid">
              {MERCH.map((item) => (
                <article key={item.id}>
                  <h3>{item.name}</h3>
                  <p>{item.blurb}</p>
                  <button type="button" onClick={() => setNote("Demo / Preview — checkout activates once Mainnet wallet is live.")}>
                    {item.amount} Pi
                  </button>
                </article>
              ))}
            </div>
            <button type="button" data-testid="shipping-policy" onClick={() => setPolicy(true)}>
              Shipping & Returns Policy
            </button>
          </section>
        ) : null}

        {tab === "arena" ? (
          <div className="store-roi">
            <section data-testid="sponsored-node">
              <h3>Sponsored Relay Node</h3>
              <p>
                Demo Sponsor preview for local cafés and venues on the real map. Foot-traffic discovery only — no gameplay
                advantage.
              </p>
            </section>
            <section data-testid="private-arena">
              <h3>Private Arena Hosting</h3>
              <p>Preview for custom 3v3 meetup rooms. Hosting stays Demo / Preview until live keys.</p>
            </section>
          </div>
        ) : null}
      </div>
      {policy ? (
        <div className="modal policy-layer" data-testid="shipping-modal">
          <div className="modal-card frost">
            <header>
              <h2>Shipping & Returns</h2>
              <button type="button" onClick={() => setPolicy(false)}>
                Close
              </button>
            </header>
            <p>Physical Field Gear dispatches in 5–8 business days after Mainnet checkout is live. This preview does not charge Pi or collect an address.</p>
            <p>Damaged physical items may be returned within 14 days of delivery. Unused items follow the same window once fulfillment is active.</p>
            <p>Digital cosmetics are licensed in-app and are not shipped. They are not covered by the physical return window.</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

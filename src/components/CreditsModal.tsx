interface Props {
  onClose: () => void;
}

export function CreditsModal({ onClose }: Props) {
  return (
    <div className="modal" data-testid="credits-modal">
      <div className="modal-card frost credits-card">
        <header>
          <h2>Credits</h2>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </header>
        <p>Signal District v3.2 ships real weapon, prop, and portrait assets. Required attributions are listed first.</p>
        <h3>Required CC-BY 3.0 attributions</h3>
        <ul className="credits-list" data-testid="credits-required">
          <li>
            "M4" by Kristian M (<a href="https://poly.pizza/m/9c_2lPvKB8u">https://poly.pizza/m/9c_2lPvKB8u</a>), CC-BY 3.0
          </li>
          <li>
            "Scar-H" by Kristian M (<a href="https://poly.pizza/m/9A4jh0k82NZ">https://poly.pizza/m/9A4jh0k82NZ</a>), CC-BY 3.0
          </li>
          <li>
            "Gun Case Weapons" by J-Toastie (<a href="https://poly.pizza/m/7IdoSE4MKw">https://poly.pizza/m/7IdoSE4MKw</a>), CC-BY 3.0
          </li>
          <li>
            "Soldier" (WomenSoldier) by Quaternius (<a href="https://poly.pizza/m/oAArCNHjFB">https://poly.pizza/m/oAArCNHjFB</a>), CC-BY 3.0
          </li>
        </ul>
        <h3>CC0 sources</h3>
        <ul className="credits-list">
          <li>Poly Haven — bolt-action rifle, service pistol, ammo box, medical box, military crates, stick grenade. CC0.</li>
          <li>OpenGameArt — AK-47 by Lamoot, STEN SMG by ege, semi-auto shotgun by crookedmouth, flamethrower by Lucian. CC0.</li>
          <li>
            Grab3D — metal crate and studio portraits of the soldier, female soldier, and sci-fi operator. CC0. Grab3D discloses that its models are AI-assisted.
          </li>
          <li>Poly Pizza loose ammo by Pichuliru. CC0.</li>
          <li>"SWAT" by Quaternius. CC0.</li>
        </ul>
        <p className="meta">Map tiles: © OpenStreetMap contributors, © CARTO. Dark fallback tiles © Esri.</p>
      </div>
    </div>
  );
}

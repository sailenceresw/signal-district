interface Props {
  onClose: () => void;
}

export function AboutModal({ onClose }: Props) {
  return (
    <div className="modal" data-testid="about-modal">
      <div className="modal-card frost">
      <header>
        <h2>Field Guide</h2>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </header>
      <p>
        <strong>Signal District</strong> is a grounded WebAR + open-world neighbourhood action game. You are a
        Field Relay Operator clearing jammed city blocks after an autonomous mesh blackout.
      </p>
      <h3>Story</h3>
      <ol>
        <li>Chapter 1 — First Block: win the opening street fight and recalibrate Relay Node A.</li>
        <li>Chapter 2 — The District Grid: fight with your squad, capture nodes, and collect Supply Crates.</li>
        <li>Chapter 3 — The District Commander: tag out the heavy operator holding the plaza.</li>
      </ol>
      <h3>Modes</h3>
      <ul>
        <li>Regular Mode — 3D street match with cover, squads, and Relay Nodes.</li>
        <li>Play with Friends — create or join a room, then start the same match together.</li>
        <li>Start Live Camera AR — real rear camera and gyro aim. If the camera cannot open, the match pauses.</li>
        <li>Open-World Map — real streets, GPS or Scout Mode, then engage in Regular Mode or Live Camera AR.</li>
      </ul>
      <h3>Controls</h3>
      <p>
        Desktop: WASD move, mouse look, click fire, right mouse ADS, R reload, G smoke, Q EMP, E interact.
        Mobile: left stick, drag to look, Fire / ADS / Reload / Smoke / EMP. Pi Browser portrait is supported.
      </p>
      <h3>Pi integration</h3>
      <p>
        The official Pi SDK is loaded for username + payments scopes. Outside Pi Browser the game runs in Demo /
        Guest Mode. This Production Mainnet app uses user-to-app cosmetic payments only: finishes, a callsign
        badge, and a Field Founder Pass. Live checkout also needs the app wallet in Pi Developers, a public HTTPS
        deployment, and server-only PI_NETWORK_API_KEY. There are no loot boxes, no pay-to-win stats, and no
        non-Pi tokens.
      </p>
      <h3>Credits</h3>
      <p>Open the Credits screen from the title menu for the full CC-BY 3.0 attributions, including M4, Scar-H, Gun Case Weapons, and WomenSoldier.</p>
      <p>"Soldier" (WomenSoldier) by Quaternius (CC-BY 3.0) — https://poly.pizza/m/oAArCNHjFB</p>
      <h3>Hackathon</h3>
      <p>Built for the Pi Next hackathon. Deadline 6 January 2027. Camera and GPS stay on-device.</p>
      </div>
    </div>
  );
}

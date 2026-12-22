interface Props {
  onClose?: () => void;
}

export function PrivacyPage({ onClose }: Props) {
  return (
    <main className="privacy" data-testid="privacy-page">
      <article className="frost">
        <h1>Signal District Privacy Policy</h1>
        <p>Last updated: 22 December 2026</p>
        <p>
          Signal District is a local field game. Live camera video and GPS coordinates are processed strictly
          on-device for AR rendering and local navigation. They are never recorded, uploaded, or stored remotely.
        </p>
        <h2>Camera</h2>
        <p>
          If you start Live Camera AR, the browser may ask for the environment camera. Frames are drawn under
          WebGL overlays on your device only. The game does not keep photos or video, and it does not replace a
          missing camera with a stock street photo.
        </p>
        <h2>Motion sensors</h2>
        <p>Device orientation is used to aim. Readings stay in memory for the current session.</p>
        <h2>GPS</h2>
        <p>
          Optional GPS centres the open-world street map on your position. Coordinates stay on-device and are not
          sent to a Signal District server, analytics service, or Pi endpoint. Map tiles are requested from
          OpenStreetMap / CARTO for the visible area only.
        </p>
        <h2>Pi account</h2>
        <p>
          If you authenticate in Pi Browser, the app may display your Pioneer username. Cosmetic payments use
          the Pi SDK. A production backend would verify access tokens and payment IDs; this build includes a
          documented stub and a Demo / Guest Mode when those credentials are absent.
        </p>
        <h2>Local storage</h2>
        <p>Loadout, mute, cosmetic unlocks, and local squad-room sync may be saved in your browser. Clearing site data removes them.</p>
        <h2>3D credits</h2>
        <p>"SWAT" by Quaternius (CC0 1.0) — https://poly.pizza/m/Btfn3G5Xv4</p>
        <p>"Soldier" by Quaternius (CC-BY 3.0) — https://poly.pizza/m/oAArCNHjFB</p>
        {onClose ? (
          <button type="button" onClick={onClose}>
            Back
          </button>
        ) : (
          <a href="/">Return to Signal District</a>
        )}
      </article>
    </main>
  );
}

import { useState } from "react";
import { CHAPTERS, dailyContract } from "../data/story";
import type { BattleMode, HudSnapshot } from "../game/types";
import { loadStory } from "../game/storyProgress";
import { PORTRAITS } from "../world/v32";

interface Props {
  hud: HudSnapshot;
  onStart: (mode: BattleMode) => void;
  onScreen: (screen: HudSnapshot["screen"]) => void;
  onSquads: () => void;
  onStory: () => void;
  onCredits: () => void;
  onContinueStory: () => void;
}

export function TitleScreen({ hud, onStart, onScreen, onSquads, onStory, onCredits, onContinueStory }: Props) {
  const story = loadStory();
  const chapter = CHAPTERS.find((item) => item.id === story.chapter) ?? CHAPTERS[0];
  const [hero, setHero] = useState<"male" | "female">("male");
  return (
    <div className="title-layer" data-testid="title-screen">
      <div className="title-card frost">
        <p className="eyebrow">Season 1 · Dead Frequency</p>
        <h1>Signal District</h1>
        <p className="lede">
          BLACKWIRE cut the relays. Take the streets back on the real camera, or drop in with friends before Midnight Zero Hour.
        </p>
        <button type="button" className="story-teaser" data-testid="story-teaser" onClick={onContinueStory}>
          Continue Story · {chapter.code} {chapter.title}
        </button>
        <p className="dispatch" data-testid="title-dispatch">
          June's Dispatch · {dailyContract()} · Streak {story.streak}
        </p>
        <div className="title-hero-mobile" data-testid="title-hero-mobile">
          <img
            src={hero === "male" ? PORTRAITS.menuMale : PORTRAITS.menuFemale}
            alt={hero === "male" ? "Male field operator" : "Female field operator"}
          />
          <div className="hero-switch">
            <button type="button" className={hero === "male" ? "active" : ""} data-testid="hero-male-mobile" onClick={() => setHero("male")}>
              Male
            </button>
            <button type="button" className={hero === "female" ? "active" : ""} data-testid="hero-female-mobile" onClick={() => setHero("female")}>
              Female
            </button>
          </div>
        </div>
        <div className="hero-actions">
          <button type="button" className="hero-primary" data-testid="start-live-ar" onClick={() => onStart("ar")}>
            Quick AR Match
            <span>Live rear camera, gyro aim, operators on your street</span>
          </button>
          <button type="button" className="hero-secondary" data-testid="play-with-friends" onClick={onSquads}>
            Play with Friends (Squad Match)
            <span>Create a room or join by code</span>
          </button>
          <button type="button" className="hero-secondary" data-testid="start-regular" onClick={() => onStart("skirmish")}>
            Regular Mode
            <span>3D street match with cover, squads, and Relay Nodes</span>
          </button>
          <button type="button" className="hero-secondary" data-testid="open-world-map" onClick={() => onScreen("map")}>
            Open-World Map
            <span>Real streets, ammo crates, and supply drops</span>
          </button>
        </div>
        <div className="title-actions">
          <button type="button" data-testid="open-story" onClick={onStory}>
            Story / Intel
          </button>
          <button type="button" data-testid="open-squads" onClick={onSquads}>
            Squads
          </button>
          <button type="button" data-testid="open-loadout" onClick={() => onScreen("loadout")}>
            Gunsmith
          </button>
          <button type="button" data-testid="open-store" onClick={() => onScreen("store")}>
            Store
          </button>
          <button type="button" data-testid="open-about" onClick={() => onScreen("about")}>
            Field Guide
          </button>
          <button type="button" data-testid="open-credits" onClick={onCredits}>
            Credits
          </button>
          <button type="button" data-testid="open-privacy" onClick={() => onScreen("privacy")}>
            Privacy
          </button>
        </div>
        <p className="meta">
          {hud.demoMode ? "Demo / Guest Mode" : "Pi Browser"} · {hud.piUser} · {hud.callsign} · Pass Lv {hud.passLevel}
        </p>
      </div>
      <aside className="title-hero" data-testid="title-hero">
        <img
          src={hero === "male" ? PORTRAITS.menuMale : PORTRAITS.menuFemale}
          alt={hero === "male" ? "Male field operator" : "Female field operator"}
        />
        <div className="hero-switch">
          <button type="button" className={hero === "male" ? "active" : ""} data-testid="hero-male" onClick={() => setHero("male")}>
            Male Operator
          </button>
          <button type="button" className={hero === "female" ? "active" : ""} data-testid="hero-female" onClick={() => setHero("female")}>
            Female Operator
          </button>
        </div>
      </aside>
    </div>
  );
}

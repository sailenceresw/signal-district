import { useState } from "react";
import { CHAPTERS, INTEL, STORY_PREMISE, dailyContract, speakerTone } from "../data/story";
import { loadStory } from "../game/storyProgress";
import { PORTRAITS, portraitForSpeaker } from "../world/v32";

interface Props {
  onClose: () => void;
  onContinue: () => void;
}

export function StoryDossier({ onClose, onContinue }: Props) {
  const progress = loadStory();
  const [tab, setTab] = useState<"chapters" | "intel">("chapters");
  return (
    <div className="modal" data-testid="story-dossier">
      <div className="modal-card frost story-card">
        <header>
          <h2>Season 1 · Dead Frequency</h2>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </header>
        <p className="story-premise">{STORY_PREMISE}</p>
        <p className="demo-banner" data-testid="intel-progress">
          Intel {progress.intel.length} / 12 · Streak {progress.streak}
        </p>
        <p data-testid="daily-contract" className="cast-line">
          <img src={PORTRAITS.female} alt="" />
          June's Dispatch · {dailyContract()} · {progress.contractDone ? "Complete" : "Open"}
        </p>
        <button type="button" className="hero-primary" data-testid="continue-story" onClick={onContinue}>
          Continue Story
        </button>
        <div className="store-tabs">
          <button type="button" className={tab === "chapters" ? "active" : ""} data-testid="story-tab-chapters" onClick={() => setTab("chapters")}>
            Chapters
          </button>
          <button type="button" className={tab === "intel" ? "active" : ""} data-testid="story-tab-intel" onClick={() => setTab("intel")}>
            Intel
          </button>
        </div>
        {tab === "chapters" ? (
          <ol className="story-chapters">
            {CHAPTERS.map((chapter) => (
              <li key={chapter.id} data-testid="story-chapter">
                <strong>
                  {chapter.code} — {chapter.title}
                </strong>
                <span> · {chapter.id < progress.chapter ? "Cleared" : chapter.id === progress.chapter ? "Current" : "Locked"}</span>
                <p>{chapter.brief}</p>
              </li>
            ))}
          </ol>
        ) : (
          <ul className="intel-list">
            {INTEL.map((file) => {
              const open = progress.intel.includes(file.id);
              return (
                <li key={file.id} data-testid="intel-file" data-open={open ? "1" : "0"}>
                  <strong>
                    {file.id} · {open ? file.title : "Encrypted LOCKED"}
                  </strong>
                  {open ? (
                    <span className={`speaker ${speakerTone(file.speaker)}`}>
                      <img src={portraitForSpeaker(file.speaker)} alt="" />
                      {file.speaker}
                    </span>
                  ) : null}
                  <p>{open ? file.snippet : "Loot a crate or supply drop to decrypt."}</p>
                </li>
              );
            })}
          </ul>
        )}
        <div className="story-end-spacer" aria-hidden="true" />
      </div>
    </div>
  );
}

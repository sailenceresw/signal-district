import { CHAPTERS, INTEL, dailyContract } from "../data/story";

const KEY = "signal-district-story-v1";

export interface StoryProgress {
  chapter: number;
  intel: string[];
  contractDay: string;
  contractDone: boolean;
  streak: number;
  crates: number;
  tags: number;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function loadStory(): StoryProgress {
  const day = today();
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as StoryProgress) : null;
    const base: StoryProgress = {
      chapter: parsed?.chapter && parsed.chapter >= 1 ? Math.min(6, parsed.chapter) : 1,
      intel: Array.isArray(parsed?.intel) ? parsed.intel : [],
      contractDay: parsed?.contractDay ?? day,
      contractDone: Boolean(parsed?.contractDone),
      streak: parsed?.streak ?? 0,
      crates: parsed?.crates ?? 0,
      tags: parsed?.tags ?? 0,
    };
    if (base.contractDay !== day) {
      base.contractDay = day;
      base.contractDone = false;
      base.crates = 0;
      base.tags = 0;
    }
    return base;
  } catch {
    return { chapter: 1, intel: [], contractDay: day, contractDone: false, streak: 0, crates: 0, tags: 0 };
  }
}

function save(progress: StoryProgress): StoryProgress {
  localStorage.setItem(KEY, JSON.stringify(progress));
  return progress;
}

export function unlockNextIntel(): { progress: StoryProgress; unlocked: string | null } {
  const progress = loadStory();
  const next = INTEL.find((file) => !progress.intel.includes(file.id));
  if (!next) return { progress, unlocked: null };
  progress.intel = [...progress.intel, next.id];
  return { progress: save(progress), unlocked: next.id };
}

export function noteCrate(): StoryProgress {
  const progress = loadStory();
  progress.crates += 1;
  return settleContract(progress);
}

export function noteTag(): StoryProgress {
  const progress = loadStory();
  progress.tags += 1;
  return settleContract(progress);
}

export function advanceChapter(): StoryProgress {
  const progress = loadStory();
  progress.chapter = Math.min(CHAPTERS.length, progress.chapter + 1);
  return save(progress);
}

function settleContract(progress: StoryProgress): StoryProgress {
  const text = dailyContract();
  const done =
    (text.includes("Ammo") && progress.crates >= 2 && progress.tags >= 12) ||
    (text.includes("Supply") && progress.crates >= 1 && progress.tags >= 8) ||
    (text.includes("Intel") && progress.crates >= 1);
  if (done && !progress.contractDone) {
    progress.contractDone = true;
    progress.streak += 1;
  }
  return save(progress);
}

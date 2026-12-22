import { useEffect, useMemo, useRef, useState } from "react";
import { AboutModal } from "./components/AboutModal";
import { CreditsModal } from "./components/CreditsModal";
import { Hud } from "./components/Hud";
import { LoadoutPanel } from "./components/LoadoutPanel";
import { OpenWorldMap } from "./components/OpenWorldMap";
import { PrivacyPage } from "./components/PrivacyPage";
import { SquadArena } from "./components/SquadArena";
import { StorePanel } from "./components/StorePanel";
import { StoryDossier } from "./components/StoryDossier";
import { TitleScreen } from "./components/TitleScreen";
import { CHAPTERS } from "./data/story";
import { loadStory } from "./game/storyProgress";
import { SignalEngine, type RemoteActor } from "./game/engine";
import { loadLoadout, loadPassProgress, passLevelFromXp, saveLoadout } from "./game/persist";
import type { BattleMode, EncounterSpec, HudSnapshot, LoadoutState, Screen } from "./game/types";
import { SquadClient } from "./multiplayer/protocol";
import { authenticatePi, initPi, verifyAccessTokenStub } from "./pi/sdk";

const EMPTY_HUD: HudSnapshot = {
  screen: "title",
  playing: false,
  mode: null,
  chapter: 1,
  chapterTitle: "Signal District",
  objective: "",
  health: 100,
  shield: 60,
  heat: 0,
  mag: 28,
  reserve: 112,
  reloading: false,
  ads: false,
  muted: false,
  taggedOut: false,
  smoke: 2,
  emp: 2,
  radio: [],
  damageDirs: [],
  nodes: [],
  minimap: [],
  playerX: 0,
  playerZ: 0,
  yaw: 0,
  allyScore: 0,
  rivalScore: 0,
  wave: 0,
  bossHp: null,
  bossMax: null,
  gpsEnabled: false,
  gpsLabel: "Free roam",
  arLive: false,
  arFallback: false,
  cameraStatus: "STANDBY",
  gyroOn: false,
  cameraLive: false,
  cameraBlocked: false,
  practicePreview: false,
  squadLabel: "",
  fireMode: "auto",
  reloadProgress: 0,
  lowAmmo: false,
  kills: 0,
  deaths: 0,
  respawnIn: 0,
  scoreboard: [],
  slots: [],
  encounterId: null,
  encounterName: "",
  victory: false,
  passXp: 0,
  passLevel: 1,
  smokeFx: false,
  empFx: false,
  weaponName: "AK-47",
  callsign: "FIELD-OP",
  skin: "field-grey",
  inCover: false,
  hitMarker: false,
  lowArmor: false,
  prompt: "",
  toast: "",
  founderPass: false,
  piUser: "Guest Operator",
  demoMode: true,
};

function screenFromPath(): Screen {
  return window.location.pathname.startsWith("/privacy") ? "privacy" : "title";
}

function remotesFromRoom(squad: SquadClient): RemoteActor[] {
  const room = squad.room;
  if (!room) return [];
  const actors = new Map((room.match.actors ?? []).map((actor) => [actor.id, actor]));
  return room.players
    .filter((player) => player.id !== squad.playerId)
    .map((player, index) => {
      const actor = actors.get(player.id);
      const lane = player.team === "ally" ? 1 : -1;
      return {
        id: player.id,
        name: actor?.name ?? player.name,
        team: actor?.team ?? player.team,
        x: actor?.x ?? lane * (2.2 + index * 1.4),
        z: actor?.z ?? (player.team === "ally" ? 36 : -24),
        yaw: actor?.yaw ?? 0,
        hp: actor?.hp ?? 100,
        tagged: actor?.tagged ?? false,
      };
    });
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const engineRef = useRef<SignalEngine | null>(null);
  const squad = useMemo(() => new SquadClient(), []);
  const matchEntered = useRef(false);
  const [hud, setHud] = useState<HudSnapshot>(EMPTY_HUD);
  const [loadout, setLoadout] = useState<LoadoutState>(loadLoadout);
  const [screen, setScreen] = useState<Screen>(screenFromPath);
  const [squadsOpen, setSquadsOpen] = useState(() => Boolean(new URLSearchParams(window.location.search).get("squad")));
  const [storyOpen, setStoryOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);

  useEffect(() => {
    const pass = loadPassProgress();
    setHud((current) => ({ ...current, passXp: pass.xp, passLevel: passLevelFromXp(pass.xp) }));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;
    const engine = new SignalEngine({ canvas, video });
    engineRef.current = engine;
    engine.setLoadout(loadLoadout());
    const unsub = engine.onHud(setHud);
    void initPi().then((session) => {
      engine.setIdentity(session.user?.username ?? "Guest Operator", session.demoMode);
    });
    if (screenFromPath() === "privacy") {
      engine.setScreen("privacy");
    }
    return () => {
      unsub();
      engine.dispose();
      engineRef.current = null;
    };
  }, [squad]);

  useEffect(() => {
    return () => squad.dispose();
  }, [squad]);

  const go = (next: Screen): void => {
    setScreen(next);
    engineRef.current?.setScreen(next);
    const path = next === "privacy" ? "/privacy" : "/";
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path);
    }
  };

  const start = (mode: BattleMode): void => {
    matchEntered.current = false;
    engineRef.current?.clearMatch();
    setScreen("play");
    void engineRef.current?.startMode(mode);
  };

  const engage = (encounter: EncounterSpec, mode: BattleMode): void => {
    matchEntered.current = false;
    engineRef.current?.clearMatch();
    setScreen("play");
    void engineRef.current?.startEncounter(encounter, mode).catch((error: unknown) => {
      console.error(error instanceof Error ? error.message : "Engage failed");
    });
  };

  const enterSquadMatch = (): void => {
    const room = squad.room;
    const engine = engineRef.current;
    if (!room?.match.started || !engine || matchEntered.current) return;
    const me = room.players.find((player) => player.id === squad.playerId);
    const remotes = remotesFromRoom(squad);
    matchEntered.current = true;
    setSquadsOpen(false);
    engine.prepareMatch(me?.team ?? "ally", room.code, remotes);
    engine.bindRemoteHit((playerId, damage) => {
      void squad.reportHit(playerId, damage);
    });
    setScreen("play");
    void engine
      .startMode(room.mode === "ffa" ? "ar" : room.mode === "hold" || room.mode === "raid" ? "holdout" : "skirmish")
      .then(() => engine.syncRemotes(remotesFromRoom(squad)));
  };

  useEffect(() => {
    return squad.onRoom((room) => {
      if (room?.match.started) enterSquadMatch();
    });
  }, [squad]);

  useEffect(() => {
    if (!hud.playing) return;
    const timer = window.setInterval(() => {
      const engine = engineRef.current;
      const room = squad.room;
      if (!engine || !room?.match.started) return;
      const me = room.players.find((player) => player.id === squad.playerId);
      const pose = engine.localPose();
      void squad.pushPose({
        id: squad.playerId,
        name: me?.name ?? pose.name,
        team: me?.team ?? pose.team,
        x: pose.x,
        z: pose.z,
        yaw: pose.yaw,
        hp: pose.hp,
        tagged: pose.tagged,
      });
      engine.syncRemotes(remotesFromRoom(squad));
      engine.applyMatchHits(squad.hits(), squad.playerId);
    }, 160);
    return () => window.clearInterval(timer);
  }, [hud.playing, squad]);

  const updateLoadout = (next: LoadoutState): void => {
    setLoadout(next);
    saveLoadout(next);
    engineRef.current?.setLoadout(next);
  };

  const privacyOpen = screen === "privacy" || hud.screen === "privacy";
  const appClass = [
    "app",
    hud.smokeFx ? "fx-smoke" : "",
    hud.empFx ? "fx-emp" : "",
    screen === "map" ? "map-open" : "",
    hud.cameraLive ? "camera-live" : "",
    hud.practicePreview ? "practice-preview" : "",
    hud.playing ? "playing" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={appClass} data-testid="app-root">
      {hud.playing && hud.practicePreview && !hud.cameraLive ? (
        <div className="ar-backdrop" data-testid="practice-backdrop" style={{ backgroundImage: "url(/ar-street-backdrop.jpg)" }} />
      ) : null}
      <video ref={videoRef} className="ar-video" playsInline muted data-testid="ar-video" />
      <canvas
        ref={canvasRef}
        className="game-canvas"
        data-testid="game-canvas"
        onPointerMove={(event) => {
          if (hud.playing && event.pointerType !== "mouse") {
            engineRef.current?.addLook(event.movementX, event.movementY);
          }
        }}
      />
      {privacyOpen ? (
        <PrivacyPage
          onClose={() => {
            go("title");
          }}
        />
      ) : null}
      {!privacyOpen && screen === "title" && !hud.playing ? (
        <TitleScreen
          hud={hud}
          onStart={start}
          onScreen={go}
          onSquads={() => setSquadsOpen(true)}
          onStory={() => setStoryOpen(true)}
          onCredits={() => setCreditsOpen(true)}
          onContinueStory={() => {
            const chapter = CHAPTERS.find((item) => item.id === loadStory().chapter) ?? CHAPTERS[0];
            start(chapter.mode);
          }}
        />
      ) : null}
      {screen === "map" ? <OpenWorldMap onEngage={engage} onClose={() => go("title")} onSquads={() => setSquadsOpen(true)} /> : null}
      {squadsOpen ? (
        <SquadArena
          callsign={loadout.callsign}
          client={squad}
          onClose={() => setSquadsOpen(false)}
          onCallsign={(callsign) => updateLoadout({ ...loadout, callsign })}
          onStartMatch={() => {
            void squad.startMatch().then(() => enterSquadMatch());
          }}
        />
      ) : null}
      {storyOpen ? (
        <StoryDossier
          onClose={() => setStoryOpen(false)}
          onContinue={() => {
            setStoryOpen(false);
            const chapter = CHAPTERS.find((item) => item.id === loadStory().chapter) ?? CHAPTERS[0];
            start(chapter.mode);
          }}
        />
      ) : null}
      {hud.playing ? (
        <Hud
          hud={hud}
          onMute={() => engineRef.current?.setMuted(!hud.muted)}
          onReload={() => engineRef.current?.reload()}
          onSmoke={() => engineRef.current?.throwSmoke()}
          onEmp={() => engineRef.current?.throwEmp()}
          onRecon={() => engineRef.current?.deployRecon()}
          onAds={(ads) => engineRef.current?.setAds(ads)}
          onFire={(held) => engineRef.current?.setFire(held)}
          onMap={() => go("map")}
          onExit={() => go(hud.encounterId ? "map" : "title")}
          onStick={(x, y) => engineRef.current?.setMoveStick(x, y)}
          onRetryCamera={() => {
            void engineRef.current?.retryCamera();
          }}
          onToggleCamera={() => {
            void engineRef.current?.toggleCameraFacing();
          }}
          onRecenter={() => engineRef.current?.recenterGyro()}
          onPlayRegular={() => start("skirmish")}
          onPractice={(on) => engineRef.current?.setPracticePreview(on)}
          onSlot={(slot) => engineRef.current?.switchSlot(slot)}
          onSidearm={() => engineRef.current?.swapSidearm()}
        />
      ) : null}
      {screen === "loadout" ? (
        <LoadoutPanel loadout={loadout} onChange={updateLoadout} onClose={() => go("title")} />
      ) : null}
      {screen === "store" ? (
        <StorePanel
          loadout={loadout}
          demoMode={hud.demoMode}
          passLevel={hud.passLevel}
          passXp={hud.passXp}
          onChange={updateLoadout}
          onAuth={() => {
            void authenticatePi(() => undefined).then(async (result) => {
              if (!result) return;
              await verifyAccessTokenStub(result.accessToken);
              engineRef.current?.setIdentity(result.user.username, false);
            });
          }}
          onClose={() => go("title")}
        />
      ) : null}
      {screen === "about" ? <AboutModal onClose={() => go("title")} /> : null}
      {creditsOpen ? <CreditsModal onClose={() => setCreditsOpen(false)} /> : null}
    </div>
  );
}

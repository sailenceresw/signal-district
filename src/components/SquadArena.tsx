import { useEffect, useState } from "react";
import {
  DEMO_LEADERBOARD,
  inviteLink,
  type SquadClient,
  type SquadMode,
  type SquadRoom,
  type SquadTeam,
} from "../multiplayer/protocol";
import { PORTRAITS, portraitForName } from "../world/v32";

interface Props {
  callsign: string;
  client: SquadClient;
  onClose: () => void;
  onStartMatch: () => void;
  onCallsign: (callsign: string) => void;
}

export function SquadArena({ callsign, client, onClose, onStartMatch, onCallsign }: Props) {
  const [draft, setDraft] = useState(callsign);
  const [tab, setTab] = useState<"room" | "board">("room");
  const [mode, setMode] = useState<SquadMode>("skirmish");
  const [team, setTeam] = useState<SquadTeam>("ally");
  const [code, setCode] = useState("");
  const [room, setRoom] = useState<SquadRoom | null>(client.room);
  const [note, setNote] = useState("Create a room or join with a code.");
  const [transport, setTransport] = useState(client.transport);

  useEffect(() => {
    const unsub = client.onRoom((next) => {
      setRoom(next);
      setTransport(client.transport);
    });
    const invited = new URLSearchParams(window.location.search).get("squad");
    if (invited) setCode(invited.toUpperCase());
    return () => {
      unsub();
    };
  }, [client]);

  const copyInvite = async (): Promise<void> => {
    if (!room) return;
    const link = inviteLink(room.code);
    try {
      await navigator.clipboard.writeText(link);
      setNote("Invite link copied.");
    } catch {
      setNote(link);
    }
  };

  return (
    <div className="modal" data-testid="squad-arena">
      <div className="modal-card frost squad-card">
        <header>
          <h2>Squad Arena</h2>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="store-tabs">
          <button type="button" className={tab === "room" ? "active" : ""} onClick={() => setTab("room")}>
            Squad Room
          </button>
          <button type="button" className={tab === "board" ? "active" : ""} data-testid="leaderboard-tab" onClick={() => setTab("board")}>
            City Operator Leaderboard
          </button>
        </div>
        {tab === "board" ? (
          <section data-testid="leaderboard">
            <p className="demo-banner">Demo preview data · ranked by Relay Node captures and pulse tags</p>
            <ol className="leaderboard">
              {DEMO_LEADERBOARD.map((row, index) => (
                <li key={row.callsign} className="squad-portrait-row">
                  <img src={portraitForName(row.callsign, index)} alt="" />
                  <strong>{row.callsign}</strong>
                  <span>
                    {row.captures} captures · {row.tags} tags
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ) : (
          <>
            <p className="demo-banner" data-testid="squad-transport">
              {transport === "LIVE ROOM"
                ? "LIVE ROOM"
                : "Local same-browser sync · /api/squads unavailable, using BroadcastChannel"}
            </p>
            <p>{note}</p>
            <label>
              Callsign
              <input
                data-testid="callsign-input"
                value={draft}
                maxLength={16}
                onChange={(event) => setDraft(event.target.value.toUpperCase())}
                onBlur={() => onCallsign(draft.trim() || callsign)}
              />
            </label>
            <div className="squad-grid">
              <label>
                Mode
                <select value={mode} onChange={(event) => setMode(event.target.value as SquadMode)} data-testid="squad-mode">
                  <option value="skirmish">Squad Skirmish (3v3)</option>
                  <option value="ffa">Free-For-All AR</option>
                  <option value="hold">Co-op Supply Hold</option>
                </select>
              </label>
              <label>
                Team
                <select value={team} onChange={(event) => setTeam(event.target.value as SquadTeam)} data-testid="squad-team">
                  <option value="ally">Allied Blue</option>
                  <option value="rival">Rival Amber</option>
                </select>
              </label>
            </div>
            <div className="squad-actions">
              <button
                type="button"
                data-testid="create-room"
                onClick={() => {
                  void client
                    .create(draft.trim() || callsign, mode, team)
                    .then((next) => {
                      setRoom(next);
                      setTransport(client.transport);
                      setNote(`Room ${next.code} is open. Share the code, then start the match.`);
                    })
                    .catch((error: unknown) => setNote(error instanceof Error ? error.message : "Could not create room"));
                }}
              >
                Create Room
              </button>
              <label>
                Join code
                <input
                  data-testid="join-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value.toUpperCase())}
                  placeholder="SOHO-42"
                />
              </label>
              <button
                type="button"
                data-testid="join-room"
                onClick={() => {
                  void client
                    .join(code, draft.trim() || callsign, team)
                    .then((next) => {
                      setRoom(next);
                      setTransport(client.transport);
                      setNote(`Joined ${next.code}.`);
                    })
                    .catch((error: unknown) => setNote(error instanceof Error ? error.message : "Could not join room"));
                }}
              >
                Join Room
              </button>
            </div>
            {room ? (
              <section data-testid="squad-roster">
                <p>
                  Room <strong data-testid="room-code">{room.code}</strong> · {room.mode === "ffa" ? "Free-For-All AR" : room.mode === "hold" ? "Co-op Supply Hold" : "Squad Skirmish (3v3)"}
                <p className="demo-banner" data-testid="squad-fallback">
                  {client.transport === "LIVE ROOM" ? "LIVE ROOM" : "Local same-browser sync · /api/squads fallback"}
                </p>
                </p>
                <button type="button" data-testid="copy-invite" onClick={() => void copyInvite()}>
                  Copy invite link
                </button>
                <button
                  type="button"
                  data-testid="ready-toggle"
                  onClick={() => {
                    const me = room.players.find((player) => player.id === client.playerId);
                    void client.setReady(!me?.ready);
                  }}
                >
                  {room.players.find((player) => player.id === client.playerId)?.ready ? "Ready" : "Not ready"}
                </button>
                <button type="button" className="hero-primary" data-testid="start-match" onClick={onStartMatch}>
                  Start Match
                </button>
                <ul className="squad-roster-cards">
                  {room.players.map((player, index) => (
                    <li key={player.id} data-testid="roster-player" className="squad-portrait-row">
                      <img src={player.team === "ally" ? PORTRAITS.male : portraitForName(player.name, index)} alt="" />
                      <span>
                        {player.name} · {player.team === "ally" ? "Allied Blue" : "Rival Amber"} · {player.ready ? "Ready" : "Standby"} · {player.score} pts · {player.captures} captures
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}

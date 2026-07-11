"use client";

import { useCallback, useEffect, useState } from "react";

type Mark = "X" | "O";
type Screen = "lobby" | "matchmaking" | "room" | "game";
type RoomState = {
  id: string;
  status: "waiting" | "active" | "finished";
  board: (Mark | null)[];
  turn: Mark;
  winner: Mark | "draw" | null;
  players: { X: string; O: string | null };
  you: Mark;
};

const emptyBoard = Array<Mark | null>(25).fill(null);
const starterBoard: (Mark | null)[] = [
  "X", null, null, "O", null,
  null, "X", null, "O", null,
  null, null, "X", null, null,
  "O", "O", null, "X", null,
  null, null, null, null, null,
];

async function roomRequest(body: Record<string, unknown>) {
  const response = await fetch("/api/rooms", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error("Room service unavailable");
  return response.json() as Promise<RoomState>;
}

export default function Home() {
  const [screen, setScreen] = useState<Screen>("lobby");
  const [room, setRoom] = useState<RoomState | null>(null);
  const [roomCode, setRoomCode] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("room")?.toUpperCase() ?? "";
  });
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [joinMode] = useState(() => {
    if (typeof window === "undefined") return false;
    return Boolean(new URLSearchParams(window.location.search).get("room"));
  });
  const [matchStarted, setMatchStarted] = useState(false);

  const reset = () => {
    setScreen("lobby");
    setRoom(null);
    setRoomCode("");
    setMatchStarted(false);
    setError("");
  };

  const createRoom = async () => {
    setError("");
    try {
      const nextRoom = await roomRequest({ action: "create" });
      setRoom((current) => ({ ...nextRoom, you: current?.you ?? nextRoom.you }));
      setRoomCode(nextRoom.id);
      setScreen("room");
      window.history.replaceState({}, "", `?room=${nextRoom.id}`);
    } catch {
      setError("Couldn’t open a room. Try again in a moment.");
    }
  };

  const findRandom = async () => {
    setError("");
    setScreen("matchmaking");
    try {
      const nextRoom = await roomRequest({ action: "random" });
      setRoom(nextRoom);
      setRoomCode(nextRoom.id);
      setMatchStarted(nextRoom.status === "active");
      if (nextRoom.status === "active") setScreen("game");
    } catch {
      setError("Couldn’t find a match. Try again in a moment.");
      setScreen("lobby");
    }
  };

  const joinRoom = async () => {
    if (roomCode.trim().length < 4) return setError("Enter a valid room code.");
    setError("");
    try {
      const nextRoom = await roomRequest({ action: "join", roomId: roomCode.trim().toUpperCase() });
      setRoom(nextRoom);
      setScreen("game");
      window.history.replaceState({}, "", `?room=${nextRoom.id}`);
    } catch {
      setError("That room doesn’t exist or is already full.");
    }
  };

  const refreshRoom = useCallback(async () => {
    if (!room?.id) return;
    try {
      const response = await fetch(`/api/rooms?roomId=${room.id}`);
      if (!response.ok) return;
      const nextRoom = await response.json() as RoomState;
      setRoom((current) => ({ ...nextRoom, you: current?.you ?? nextRoom.you }));
      if (nextRoom.status === "active") {
        setMatchStarted(true);
        setScreen("game");
      }
    } catch {
      // A dropped poll is harmless; the next interval will retry.
    }
  }, [room]);

  useEffect(() => {
    if (!room?.id || room.status === "finished") return;
    const interval = window.setInterval(refreshRoom, 1200);
    return () => window.clearInterval(interval);
  }, [room?.id, room?.status, refreshRoom]);

  const play = async (index: number) => {
    if (!room || room.status !== "active" || room.turn !== room.you || room.board[index]) return;
    try {
      const nextRoom = await roomRequest({ action: "move", roomId: room.id, index, mark: room.you });
      setRoom(nextRoom);
    } catch {
      setError("That move was already taken. The board is catching up.");
      refreshRoom();
    }
  };

  const share = async () => {
    const link = `${window.location.origin}?room=${roomCode}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(`Copy this room code: ${roomCode}`);
    }
  };

  const displayRoom = room ?? {
    id: roomCode || "NOVA-42",
    status: "waiting" as const,
    board: starterBoard,
    turn: "X" as Mark,
    winner: null,
    players: { X: "You", O: null },
    you: "X" as Mark,
  };
  const isWaiting = screen === "room" && displayRoom.status === "waiting";
  const gameOver = displayRoom.winner !== null;
  const statusText = gameOver
    ? displayRoom.winner === "draw" ? "Board full. Beautiful chaos." : `${displayRoom.winner} takes the line.`
    : displayRoom.turn === displayRoom.you ? "Your move" : "Opponent’s move";

  return (
    <main className="site-shell">
      <header className="topbar">
        <button className="brand" onClick={reset} aria-label="Go home">
          <span className="brand-mark"><span>×</span><span>○</span></span>
          <span>fourfold</span>
        </button>
        <div className="topbar-actions">
          {screen !== "lobby" && <button className="quiet-button" onClick={reset}>Leave game</button>}
          <span className="online-pill"><span className="online-dot" /> anonymous play</span>
        </div>
      </header>

      {screen === "lobby" && (
        <section className="lobby-layout">
          <div className="lobby-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> strategy, simplified</div>
            <h1>Five by five.<br /><em>Four in a row.</em></h1>
            <p className="lede">A tiny board with just enough room for a grandmaster arc. No accounts, no noise — just you, your opponent, and one beautifully dangerous diagonal.</p>
            <div className="lobby-actions">
              <button className="primary-button" onClick={findRandom}>Find a random opponent <span>↗</span></button>
              <button className="secondary-button" onClick={createRoom}>Create a friend room <span>＋</span></button>
            </div>
            <div className="feature-row">
              <span><b>01</b> no sign-up</span><span><b>02</b> instant rooms</span><span><b>03</b> 4 to win</span>
            </div>
          </div>
          <div className="lobby-board-wrap" aria-label="Sample five by five game board">
            <div className="board-note note-top">THE LITTLE BOARD<br />WITH BIG FEELINGS</div>
            <div className="sample-board">
              {starterBoard.map((mark, index) => <div className={`cell sample-cell ${mark ? `mark-${mark.toLowerCase()}` : ""}`} key={index}>{mark}</div>)}
              <div className="sample-win-line" />
            </div>
            <div className="board-note note-bottom"><span>◇</span> MADE FOR<br />REMATCHES</div>
            <div className="corner-stamp">EST.<br /><b>2024</b></div>
          </div>
          <div className="join-card">
            <div className="card-kicker">PLAY WITH A FRIEND</div>
            <h2>Got a room code?</h2>
            <p>Drop it here and get straight to the board.</p>
            <div className="join-input-row">
              <input aria-label="Room code" value={roomCode} onChange={(event) => setRoomCode(event.target.value.toUpperCase())} placeholder="e.g. NOVA-42" maxLength={12} />
              <button aria-label="Join room" onClick={joinRoom}>→</button>
            </div>
            {joinMode && <p className="invite-hint">Your friend sent you an invite. Nice.</p>}
            {error && <p className="error-text">{error}</p>}
          </div>
        </section>
      )}

      {screen === "matchmaking" && (
        <section className="center-stage">
          <div className="search-orbit"><span className="orbit-dot dot-one" /><span className="orbit-dot dot-two" /><span className="orbit-dot dot-three" /><span className="orbit-center">×○</span></div>
          <div className="eyebrow centered"><span className="eyebrow-line" /> matchmaking <span className="eyebrow-line" /></div>
          <h1>Looking for your<br /><em>next nemesis.</em></h1>
          <p className="lede centered-copy">Finding someone anonymous, available, and potentially far too confident.</p>
          <div className="search-status"><span className="pulse-dot" /> scanning the board <span className="search-count">{matchStarted ? "opponent found" : "2,481 players online"}</span></div>
          <button className="quiet-button cancel-search" onClick={reset}>Cancel search</button>
        </section>
      )}

      {screen === "room" && isWaiting && (
        <section className="room-layout">
          <div className="room-copy">
            <div className="eyebrow"><span className="eyebrow-line" /> private room</div>
            <h1>Send the link.<br /><em>Start the drama.</em></h1>
            <p className="lede">Your room is ready. Invite one friend and settle the important questions in life, like who gets the first corner.</p>
            <div className="room-code-block"><span>ROOM CODE</span><strong>{displayRoom.id}</strong></div>
            <button className="primary-button" onClick={share}>{copied ? "Link copied ✓" : "Copy invite link ↗"}</button>
            <p className="tiny-note">Anyone with the link can join. No account required.</p>
          </div>
          <div className="waiting-board-card">
            <div className="waiting-card-top"><span><span className="online-dot" /> room open</span><span>waiting for one</span></div>
            <div className="mini-board">{emptyBoard.map((_, index) => <div className="cell empty-cell" key={index} />)}</div>
            <div className="waiting-footer"><span className="avatar-dot">X</span><span>You’re playing X</span><span className="waiting-dashes">···</span></div>
          </div>
        </section>
      )}

      {screen === "game" && (
        <section className="game-layout">
          <div className="game-intro"><div className="eyebrow"><span className="eyebrow-line" /> room {displayRoom.id}</div><h1>Make your<br /><em>mark.</em></h1><p className="lede">Four connected cells wins. The center is tempting. The corners are patient.</p><div className="game-tip"><span>✦</span><div><b>tiny tactic</b><br />Look twice at every diagonal.</div></div></div>
          <div className="game-panel">
            <div className="game-panel-head"><div><span className="turn-label">{statusText}</span><strong>{gameOver ? "Game complete" : `Turn ${displayRoom.turn}`}</strong></div><div className="players"><span className="player-chip active-chip"><i className="x-symbol">×</i> You</span><span className="versus">vs</span><span className="player-chip"><i className="o-symbol">○</i> {displayRoom.players.O || "Friend"}</span></div></div>
            <div className="game-board" role="grid" aria-label="Tic tac toe board">{displayRoom.board.map((mark, index) => <button className={`cell game-cell ${mark ? `mark-${mark.toLowerCase()}` : ""}`} key={index} onClick={() => play(index)} disabled={Boolean(mark) || gameOver || displayRoom.turn !== displayRoom.you} role="gridcell" aria-label={mark ? `${mark} at cell ${index + 1}` : `Empty cell ${index + 1}`}>{mark}</button>)}</div>
            <div className="game-panel-foot"><span><i className="x-symbol">×</i> {displayRoom.players.X}</span><span className="board-rule">4 in a row wins</span><span><i className="o-symbol">○</i> {displayRoom.players.O || "waiting"}</span></div>
            {(gameOver || error) && <div className="game-result"><span>{error || (displayRoom.winner === "draw" ? "A noble draw." : `${displayRoom.winner} wins this round.`)}</span><button onClick={reset}>{gameOver ? "Play again" : "Dismiss"} →</button></div>}
          </div>
        </section>
      )}

      <footer className="site-footer"><span>FOURFOLD / ANONYMOUS GAMES</span><span>made for the rematch</span></footer>
    </main>
  );
}

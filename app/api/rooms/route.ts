import { NextResponse } from "next/server";

type Mark = "X" | "O";
type Room = {
  id: string;
  status: "waiting" | "active" | "finished";
  board: (Mark | null)[];
  turn: Mark;
  winner: Mark | "draw" | null;
  players: { X: string; O: string | null };
  updatedAt: number;
};

const rooms = new Map<string, Room>();
let waitingRandom: string | null = null;

function roomId() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

function makeRoom(): Room {
  const id = roomId();
  const room: Room = { id, status: "waiting", board: Array(25).fill(null), turn: "X", winner: null, players: { X: "Anonymous X", O: null }, updatedAt: Date.now() };
  rooms.set(id, room);
  return room;
}

function hasWinner(board: (Mark | null)[], index: number, mark: Mark) {
  const row = Math.floor(index / 5);
  const col = index % 5;
  return [[1, 0], [0, 1], [1, 1], [1, -1]].some(([dr, dc]) => {
    let count = 1;
    for (const sign of [-1, 1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < 5 && c >= 0 && c < 5 && board[r * 5 + c] === mark) {
        count++;
        r += dr * sign;
        c += dc * sign;
      }
    }
    return count >= 4;
  });
}

function publicRoom(room: Room, you: Mark) {
  return { ...room, you };
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("roomId")?.toUpperCase();
  const mark = params.get("mark") === "O" ? "O" : "X";
  const room = id ? rooms.get(id) : undefined;
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  return NextResponse.json(publicRoom(room, mark));
}

export async function POST(request: Request) {
  const body = await request.json() as { action?: string; roomId?: string; index?: number; mark?: Mark };
  if (body.action === "create") {
    return NextResponse.json(publicRoom(makeRoom(), "X"));
  }
  if (body.action === "random") {
    let room = waitingRandom ? rooms.get(waitingRandom) : undefined;
    if (room && room.status === "waiting") {
      room.players.O = "Anonymous O";
      room.status = "active";
      room.updatedAt = Date.now();
      waitingRandom = null;
      return NextResponse.json(publicRoom(room, "O"));
    }
    room = makeRoom();
    waitingRandom = room.id;
    return NextResponse.json(publicRoom(room, "X"));
  }
  const id = body.roomId?.toUpperCase();
  const room = id ? rooms.get(id) : undefined;
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  if (body.action === "join") {
    if (room.players.O) return NextResponse.json({ error: "Room is full" }, { status: 409 });
    room.players.O = "Anonymous O";
    room.status = "active";
    room.updatedAt = Date.now();
    return NextResponse.json(publicRoom(room, "O"));
  }
  if (body.action === "move") {
    const index = body.index;
    const mark = body.mark;
    if (typeof index !== "number" || index < 0 || index > 24 || !mark || room.status !== "active" || room.turn !== mark || room.board[index]) {
      return NextResponse.json({ error: "Invalid move" }, { status: 409 });
    }
    room.board[index] = mark;
    room.winner = hasWinner(room.board, index, mark) ? mark : room.board.every(Boolean) ? "draw" : null;
    room.status = room.winner ? "finished" : "active";
    room.turn = mark === "X" ? "O" : "X";
    room.updatedAt = Date.now();
    return NextResponse.json(publicRoom(room, mark));
  }
  return NextResponse.json({ error: "Unknown action" }, { status: 400 });
}

export interface Player {
  id: string;
  socketId: string;
  pos: [number, number];
  hp: number;
}

export interface GameState {
  players: Record<string, Player>;
  tick: number;
}

export interface Room {
  id: string;
  players: string[]; // List of player IDs
  status: 'LOBBY' | 'STARTING' | 'IN_GAME' | 'FINISHED';
}

export interface JoinRoomPayload {
  roomId: string;
  playerId: string;
  authToken: string;
}

export interface PlayerActionPayload {
  type: 'MOVE' | 'ATTACK';
  data: any;
}

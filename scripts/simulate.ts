import { io, Socket } from 'socket.io-client';

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';
const PLAYER_COUNT = 10;
const ROOM_ID = 'test_room_1';
const ACTION_INTERVAL_MS = 100; // 10 updates per second

const simulatePlayer = (index: number) => {
  const playerId = `player_${index}`;
  const socket: Socket = io(SERVER_URL);

  socket.on('connect', () => {
    console.log(`[${playerId}] Connected. Joining room ${ROOM_ID}...`);
    
    socket.emit('JOIN_ROOM', {
      roomId: ROOM_ID,
      playerId: playerId,
      authToken: 'mock_token'
    });
  });

  socket.on('JOIN_ROOM_SUCCESS', (data) => {
    console.log(`[${playerId}] Successfully joined room. Current players: ${data.players.length}`);
    
    // Start sending actions
    setInterval(() => {
      socket.emit('PLAYER_ACTION', {
        type: 'MOVE',
        data: { x: Math.random() * 100, y: Math.random() * 100 }
      });
    }, ACTION_INTERVAL_MS);
  });

  socket.on('GAME_STATE_UPDATE', (data) => {
    // Only log occasionally to avoid console spam
    if (Math.random() < 0.01) {
      console.log(`[${playerId}] Received update from ${data.playerId}`);
    }
  });

  socket.on('disconnect', () => {
    console.log(`[${playerId}] Disconnected`);
  });

  socket.on('ERROR', (err) => {
    console.error(`[${playerId}] Error:`, err);
  });
};

console.log(`Starting simulation with ${PLAYER_COUNT} players...`);
for (let i = 0; i < PLAYER_COUNT; i++) {
  setTimeout(() => simulatePlayer(i), i * 200); // Stagger joins
}

import { Server, Socket } from 'socket.io';
import { RoomManager } from './roomManager.js';
import { JoinRoomPayload, PlayerActionPayload } from '../types/game.js';

export const setupSocketHandlers = (io: Server) => {
  io.on('connection', (socket: Socket) => {
    console.log(`User connected: ${socket.id}`);

    socket.on('JOIN_ROOM', async (payload: JoinRoomPayload) => {
      const { roomId, playerId } = payload;
      
      try {
        await socket.join(roomId);
        await RoomManager.addPlayerToRoom(roomId, playerId);
        await RoomManager.setPlayerSession(socket.id, playerId);

        console.log(`Player ${playerId} joined room ${roomId}`);

        io.to(roomId).emit('JOIN_ROOM_SUCCESS', {
          roomId,
          players: await RoomManager.getPlayersInRoom(roomId)
        });
      } catch (error) {
        console.error('Error joining room:', error);
        socket.emit('ERROR', { message: 'Failed to join room' });
      }
    });

    socket.on('PLAYER_ACTION', (payload: PlayerActionPayload) => {
      // Logic for broadcasting player actions to the room
      // In a real game, this would be validated and batched
      const rooms = Array.from(socket.rooms).filter(r => r !== socket.id);
      rooms.forEach(roomId => {
        socket.to(roomId).emit('GAME_STATE_UPDATE', {
          playerId: socket.id,
          action: payload
        });
      });
    });

    socket.on('disconnecting', async () => {
      const playerId = await RoomManager.getPlayerFromSession(socket.id);
      if (playerId) {
        for (const roomId of socket.rooms) {
          if (roomId !== socket.id) {
            await RoomManager.removePlayerFromRoom(roomId, playerId);
            socket.to(roomId).emit('PLAYER_LEFT', { playerId });
          }
        }
      }
    });

    socket.on('disconnect', () => {
      console.log(`User disconnected: ${socket.id}`);
    });
  });
};

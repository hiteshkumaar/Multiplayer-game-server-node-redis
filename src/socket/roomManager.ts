import redisClient from '../config/redis.js';

export class RoomManager {
  private static ROOM_PREFIX = 'room:';

  static async addPlayerToRoom(roomId: string, playerId: string) {
    const key = `${this.ROOM_PREFIX}${roomId}`;
    await redisClient.sAdd(key, playerId);
    await redisClient.expire(key, 3600); // 1 hour TTL
  }

  static async removePlayerFromRoom(roomId: string, playerId: string) {
    const key = `${this.ROOM_PREFIX}${roomId}`;
    await redisClient.sRem(key, playerId);
  }

  static async getPlayersInRoom(roomId: string): Promise<string[]> {
    const key = `${this.ROOM_PREFIX}${roomId}`;
    return await redisClient.sMembers(key);
  }

  static async setPlayerSession(socketId: string, playerId: string) {
    await redisClient.set(`session:${socketId}`, playerId, { EX: 3600 });
  }

  static async getPlayerFromSession(socketId: string): Promise<string | null> {
    return await redisClient.get(`session:${socketId}`);
  }
}

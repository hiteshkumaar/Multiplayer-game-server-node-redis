import { createClient } from 'redis';

let realClient: any = createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379'
});

const mockRedis = {
  storage: new Map<string, Set<string>>(),
  sessions: new Map<string, string>(),
  sAdd: async (key: string, val: string) => {
    if (!mockRedis.storage.has(key)) mockRedis.storage.set(key, new Set());
    mockRedis.storage.get(key)!.add(val);
  },
  sRem: async (key: string, val: string) => { mockRedis.storage.get(key)?.delete(val); },
  sMembers: async (key: string) => Array.from(mockRedis.storage.get(key) || []),
  set: async (key: string, val: string) => { mockRedis.sessions.set(key, val); },
  get: async (key: string) => mockRedis.sessions.get(key) || null,
  expire: async () => {},
};

let useMock = false;

export const connectRedis = async (): Promise<void> => {
  try {
    await realClient.connect();
    console.log('✅ Connected to Real Redis');
  } catch (error: any) {
    console.warn('⚠️ Redis connection failed. Falling back to In-Memory Mock.');
    useMock = true;
  }
};

const redisClient = {
  sAdd: (key: string, val: string) => useMock ? mockRedis.sAdd(key, val) : realClient.sAdd(key, val),
  sRem: (key: string, val: string) => useMock ? mockRedis.sRem(key, val) : realClient.sRem(key, val),
  sMembers: (key: string) => useMock ? mockRedis.sMembers(key) : realClient.sMembers(key),
  set: (key: string, val: string, options?: any) => useMock ? mockRedis.set(key, val) : realClient.set(key, val, options),
  get: (key: string) => useMock ? mockRedis.get(key) : realClient.get(key),
  expire: (key: string, ttl: number) => useMock ? mockRedis.expire() : realClient.expire(key, ttl),
};

export default redisClient;

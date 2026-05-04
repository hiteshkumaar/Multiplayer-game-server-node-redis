# Multiplayer Game Server (Node.js + Redis + Socket.io)

A scalable, real-time multiplayer game server designed for high-concurrency battle games. This project implements a room-based architecture with Redis-backed state management.

## 🚀 Key Features
- **Real-Time Synchronization**: Powered by Socket.io for sub-100ms latency.
- **Room Management**: Dynamic creation and cleanup of game rooms using Redis Sets.
- **Scalable Architecture**: Stateless server design allowing horizontal scaling via Redis Pub/Sub.
- **Mock Fallback**: Automatically switches to an in-memory mock if Redis is unavailable, ensuring the project is always "runnable" for demos.
- **Load Simulation**: Built-in script to simulate multiple players for performance testing.

## 🛠️ Tech Stack
- **Runtime**: Node.js (v20+)
- **Language**: TypeScript
- **Real-Time**: Socket.io
- **Database/Cache**: Redis
- **Dev Tools**: tsx (for fast execution), nodemon
- **Deployment**: Docker, Render.com

## 📂 Project Structure

### `src/` (Core Logic)
- **`index.ts`**: The main entry point. Sets up the HTTP server and attaches Socket.io.
- **`config/redis.ts`**: Redis client configuration with automated fallback logic.
- **`socket/socketHandler.ts`**: Handles the logic for every socket event (e.g., movement, joining).
- **`socket/roomManager.ts`**: Helper class to manage room membership and session tracking in Redis.
- **`types/game.ts`**: Shared TypeScript interfaces for consistent data structures.

### `scripts/` (Testing)
- **`simulate.ts`**: A robust simulation script using `socket.io-client` to stress-test the server with virtual players.

### `docs/` & Root
- **`SYSTEM_DESIGN.md`**: Detailed assignment submission including Mermaid diagrams and scaling strategies.
- **`render.yaml`**: Infrastructure-as-code for one-click deployment.
- **`docker-compose.yml`**: Full-stack container configuration.

## 🏃 How to Run

### 1. Local Development
```bash
npm install
npm run dev
```

### 2. Run Load Simulation
While the server is running, open a new terminal:
```bash
npm run simulate
```

### 3. Production Build
```bash
npm run build
npm start
```

## 🌐 Deployment
This project is configured for **Render.com**. Simply connect your GitHub repo and Render will use the `render.yaml` blueprint to provision your App and Redis instance automatically.

## 📄 Assignment Submission
For the detailed system design, architecture diagrams, and message contracts, please refer to the **[SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md)** file.

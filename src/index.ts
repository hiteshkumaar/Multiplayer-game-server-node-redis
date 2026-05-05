import dotenv from 'dotenv';
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { connectRedis } from './config/redis.js';
import { setupSocketHandlers } from './socket/socketHandler.js';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*", 
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3000;

app.use(express.json());

app.get('/', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Game Server | Status</title>
        <style>
            body {
                font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                background: radial-gradient(circle at top right, #1a1a2e, #16213e);
                color: #e94560;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                height: 100vh;
                margin: 0;
                text-align: center;
            }
            .container {
                padding: 2rem;
                background: rgba(255, 255, 255, 0.05);
                backdrop-filter: blur(10px);
                border-radius: 20px;
                border: 1px solid rgba(255, 255, 255, 0.1);
                box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37);
            }
            h1 { font-size: 2.5rem; margin-bottom: 0.5rem; color: #fff; }
            p { font-size: 1.1rem; color: #94a3b8; }
            .status-pulse {
                display: inline-block;
                width: 12px;
                height: 12px;
                background-color: #10b981;
                border-radius: 50%;
                margin-right: 8px;
                box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7);
                animation: pulse 2s infinite;
            }
            @keyframes pulse {
                0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
                70% { transform: scale(1); box-shadow: 0 0 0 10px rgba(16, 185, 129, 0); }
                100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
            }
            .badge {
                background: #0f3460;
                color: #e94560;
                padding: 0.5rem 1rem;
                border-radius: 50px;
                font-weight: bold;
                font-size: 0.9rem;
                margin-top: 1rem;
                display: inline-block;
            }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>🎮 Multiplayer Game Server</h1>
            <p><span class="status-pulse"></span> Server is running smoothly</p>
            <div class="badge">Socket.io + Redis</div>
            <p style="margin-top: 2rem; font-size: 0.8rem;">Ready for connections</p>
        </div>
    </body>
    </html>
  `);
});

app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'Multiplayer game server is running',
    timestamp: new Date().toISOString()
  });
});

const startServer = async () => {
  try {
    await connectRedis();
    
    setupSocketHandlers(io);

    httpServer.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
      console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

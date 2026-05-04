# Real-Time Multiplayer Game Server: System Design Document

This document outlines the architecture and implementation strategy for a scalable, real-time multiplayer battle game server.

---

## 1. Problem Understanding

### Objective
To build a backend system capable of handling thousands of concurrent players engaged in high-frequency, low-latency gameplay within isolated "rooms." The focus is strictly on the lifecycle between joining a room and the game session's conclusion.

### Key Challenges
*   **Latency Sensitivity:** Real-time battle games require sub-100ms updates to feel responsive.
*   **Scalability:** Handling massive spikes in traffic by horizontally scaling game server instances.
*   **State Consistency:** Ensuring all players in a room see the same game state at approximately the same time.
*   **Concurrency:** Managing simultaneous actions from multiple players within the same tick.

### Assumptions
*   Matchmaking is handled by a separate service that provides a `roomID` to the client.
*   Authentication is pre-verified; the server receives a valid session token.
*   Game state is highly volatile and does not require long-term persistence in a database until the round ends.

---

## 2. High-Level Architecture

The system follows a **stateless gateway** pattern with **Redis-backed state management** to allow horizontal scaling.

### Components
1.  **Load Balancer (Nginx/AWS ELB):** Distributes incoming WebSocket connections across multiple Game Server instances. Uses sticky sessions (IP Hash) to maintain stable WebSocket pipes.
2.  **WebSocket Gateway (Game Server):** Node.js instances running Express and Socket.IO. These servers handle client connections, validate room entry, and process gameplay logic.
3.  **Room Manager:** A logical module within the Game Server that interacts with Redis to track which players are in which rooms.
4.  **Redis (State Store):** Stores transient game state (player positions, health, projectiles). 
5.  **Redis (Pub/Sub):** Enables cross-server communication. If Player A is on Server 1 and Player B is on Server 2 (in the same room), Redis Pub/Sub ensures updates are synchronized.
6.  **MongoDB (Post-Game Analytics):** Stores final game results and player performance metrics after a round ends.

---

## 3. Architecture Diagram (Mermaid)

```mermaid
graph TD
    Client[Player Client] <--> LB[Load Balancer]
    LB <--> GS1[Game Server 1]
    LB <--> GS2[Game Server 2]
    LB <--> GS3[Game Server N]
    
    GS1 <--> RedisState[(Redis State Store)]
    GS2 <--> RedisState
    GS3 <--> RedisState
    
    GS1 <--> RedisPS{Redis Pub/Sub}
    GS2 <--> RedisPS
    GS3 <--> RedisPS
    
    GS1 -.-> Mongo[(MongoDB Persistence)]
```

---

## 4. Sequence Diagram (Mermaid)

```mermaid
sequenceDiagram
    participant C as Client
    participant LB as Load Balancer
    participant GS as Game Server
    participant R as Redis (State/PS)

    C->>LB: Connect (WSS)
    LB->>GS: Upgrade Connection
    GS->>C: Connected (Socket ID)
    
    C->>GS: JOIN_ROOM (roomID, token)
    GS->>R: Add Player to Room State
    GS->>R: Subscribe to room:roomID channel
    GS-->>C: JOIN_ROOM_SUCCESS (Initial State)
    
    Note over GS,R: Wait for all players or timer
    
    GS->>R: Update State: GAME_STARTING
    R-->>GS: Broadcast: GAME_START
    GS->>C: GAME_START (Payload)
    
    Loop Gameplay
        C->>GS: PLAYER_ACTION (Position/Input)
        GS->>R: Validate & Update Room State
        GS->>R: Publish Update to Channel
        R-->>GS: Broadcast Update
        GS->>C: GAME_STATE_UPDATE
    End
    
    GS->>R: Detect Game Over
    GS->>C: GAME_END (Results)
    GS->>R: Clean up Room
```

---

## 5. Message Contracts

### JoinRoomRequest
*Sent by client to initiate room entry.*
```json
{
  "event": "JOIN_ROOM",
  "payload": {
    "roomId": "room_12345",
    "playerId": "user_789",
    "authToken": "jwt_string"
  }
}
```

### JoinRoomResponse
*Sent by server upon successful validation.*
```json
{
  "event": "JOIN_ROOM_SUCCESS",
  "payload": {
    "roomId": "room_12345",
    "initialState": {
      "players": [{ "id": "user_789", "pos": [0,0], "hp": 100 }],
      "mapConfig": "forest_alpha"
    }
  }
}
```

### PlayerAction
*High-frequency input from client.*
```json
{
  "event": "PLAYER_ACTION",
  "payload": {
    "type": "MOVE",
    "direction": [1.0, 0.5],
    "timestamp": 1672531200000
  }
}
```

### GameStateUpdate
*Broadcasted from server (snapshot).*
```json
{
  "event": "GAME_STATE_UPDATE",
  "payload": {
    "tick": 450,
    "entities": {
      "user_789": { "p": [10.5, 5.2], "h": 95 },
      "user_101": { "p": [12.0, 4.0], "h": 100 }
    }
  }
}
```

### GameEnd
*Sent when round concludes.*
```json
{
  "event": "GAME_END",
  "payload": {
    "winner": "user_789",
    "stats": { "kills": 5, "duration": 300 }
  }
}
```

### ReconnectRequest
*Sent by client trying to resume session.*
```json
{
  "event": "RECONNECT",
  "payload": {
    "lastKnownRoomId": "room_12345",
    "playerId": "user_789"
  }
}
```

---

## 6. Room Design

*   **Creation:** Rooms are created on-demand when the first player joins or via a matchmaking trigger.
*   **Assignment:** Players are assigned to the nearest server instance via Load Balancer. The specific room metadata is stored in Redis under `room:{id}`.
*   **State Maintenance:** 
    *   **Authoritative Server:** The Game Server instance is the source of truth for logic, but Redis acts as the synchronization layer for multi-instance rooms.
    *   **Ticks:** The server runs a fixed-rate update loop (e.g., 20Hz) to process all buffered inputs and broadcast state.

---

## 7. Player Limit Justification

**Recommendation: 50 Players per Room**

### Reasoning:
*   **Latency vs Scalability:** At 50 players, the number of entity interactions (N²) is manageable. 100 players would quadruple the network traffic per client broadcast.
*   **Payload Size:** Keeping the `GameStateUpdate` payload under the MTU size (approx 1.5KB) ensures packets aren't fragmented, reducing jitter.
*   **Server Load:** A standard 2vCPU Node.js instance can comfortably manage ~500-1000 total concurrent WebSocket connections; 50 per room allows for 10-20 concurrent games per instance.

---

## 8. Real-Time Communication Design

*   **WebSocket (Socket.IO):** Chosen for its low-overhead full-duplex communication and built-in fallback mechanisms.
*   **Event-Driven:** Every input is an asynchronous event. We use an event queue to prevent blocking the main thread during heavy traffic.
*   **Broadcast Strategy:** We use `io.to(roomId).emit()` which leverages Socket.IO's internal adapter. In a scaled environment, this uses Redis Pub/Sub to reach clients on other servers.

---

## 9. Scaling Strategy

*   **Horizontal Scaling:** Add more Node.js instances behind the Load Balancer.
*   **Statelessness:** No session data is stored solely in the local memory of a single server. Any server can process an update if it has the `roomID`.
*   **Redis Pub/Sub:** Essential for the "interconnect." When Server A updates room 1, it publishes to Redis; Server B, which also has players for room 1, receives this and updates its local clients.

---

## 10. Reconnection Strategy

1.  **Session Persistence:** When a player connects, their `socket.id` is mapped to their `playerId` in Redis with a TTL of 60 seconds.
2.  **Grace Period:** If a disconnect occurs, the player's state is preserved in the room for a short window.
3.  **Recovery:** On reconnecting, the client sends a `RECONNECT` event. The server looks up the `playerId` in Redis, finds the `roomID`, and rejoins the socket to the correct room.

---

## 11. Load Balancing

*   **Transport:** We use **Sticky Sessions** (Session Affinity). WebSocket handshakes (HTTP) must hit the same server to successfully upgrade.
*   **Distribution:** Round-robin for new connections to ensure an even distribution of rooms across the cluster.

---

## 12. Fault Tolerance & Recovery

*   **Server Crash:** If an instance dies, the Load Balancer stops routing to it. Clients will attempt to reconnect. Since state is in Redis, a new instance can resume the game.
*   **Redis Sentinel/Cluster:** We use a Redis cluster to ensure high availability of the state store.
*   **Heartbeats:** Periodic pings from the server to clients detect "zombie" connections and free up room slots immediately.

---

## 13. Performance Considerations

*   **Throttling:** Limit client inputs to 30 actions per second to prevent network saturation.
*   **Binary Payloads:** Use MessagePack or Protocol Buffers instead of JSON for the `GameStateUpdate` to reduce bandwidth usage by 40-60%.
*   **Batching:** Instead of sending an update for every single movement, the server batches all changes into a single tick broadcast.

---

## 14. Bonus: Advanced Mechanics

### Lag Handling
*   **Client-Side Prediction:** Clients move immediately on local input, and the server later sends corrections (interpolation) to smooth out discrepancies.
*   **Lag Compensation:** For actions like shooting, the server keeps a short history of positions and checks if the hit "would have" happened at the client's timestamp (Backtrack).

### Anti-Cheat
*   **Server-Side Validation:** Never trust the client. The server calculates all physics. If a player moves faster than their `maxSpeed`, the server snaps them back to their last valid position.

### Heartbeat
*   Custom Ping/Pong interval every 5 seconds to accurately measure Round Trip Time (RTT) and display it to the user.

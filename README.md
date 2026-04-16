# 🚀 Distributed API Gateway & Global Rate Limiter

![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-000000?style=for-the-badge&logo=fastify&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-009639?style=for-the-badge&logo=nginx&logoColor=white)

A high-performance, horizontally scalable API gateway featuring a **Distributed Global Rate Limiting** system. Built to handle millions of requests with consistent limits across multiple instances, mirroring the architecture of systems like Cloudflare and Stripe.

## 🌟 Core Features
- **Global Coordination:** Unlike local rate limiters, this system enforces limits across a cluster of gateway nodes using a shared Redis state.
- **Atomic Sliding Window:** Uses an optimized Redis Lua script to manage request counts atomically, preventing race conditions and ensuring 100% accuracy during traffic spikes.
- **Resilient Design (Fail-Open):** If Redis becomes unavailable, the gateway implements a graceful fallback to allow traffic through, ensuring your services stay online.
- **Microservice Ready:** Comes pre-configured with Docker Compose, Nginx load balancing, and a downstream dummy API for testing.

## 🏗️ Architecture

The system uses Nginx as a primary entry point, distributing traffic across three identical Gateway nodes. Each node evaluates rate limits against a centralized Redis instance before proxying requests to the backend.



### The Rate Limiting Algorithm
We implement a **Sliding Window Counter**. By using a Redis `Sorted Set` (ZSET), we can:
1. Remove timestamps older than the current window.
2. Add the current request timestamp.
3. Count the remaining elements to determine if the user is over the limit.
4. Execute all the above in a single **Atomic Lua Script** to minimize network round-trips.

## 🚀 Getting Started

### Prerequisites
- [Docker](https://www.docker.com/) & Docker Compose
- Node.js v20+ (for local development)

### 1. Production Simulation (Distributed)
Spin up the entire cluster (Nginx, 3x Gateways, Redis, Backend):
```bash
docker-compose up --build -d

graph TD
    %% Define Nodes and Styles
    classDef external fill:#f9f,stroke:#333,stroke-width:2px,color:black;
    classDef lb fill:#e1f5fe,stroke:#0277bd,stroke-width:2px,color:black;
    classDef gateway fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px,stroke-dasharray: 5 5,color:black;
    classDef state fill:#fff3e0,stroke:#ef6c00,stroke-width:2px,color:black;
    classDef backend fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px,color:black;

    %% 1. External Clients
    Client[📱 Clients / Load Testers]:::external
    
    %% 2. Entry Point (Nginx)
    subgraph "Public Entry Point (Docker Port 80)"
        Nginx[☸️ Nginx Load Balancer<br/>(Round Robin)]:::lb
    end

    %% 3. Distributed Gateway Layer (Fastify)
    subgraph "api-gateway-net (Internal Docker Network)"
        direction TB
        
        G1[🚀 Gateway Instance 1<br/>:8080]:::gateway
        G2[🚀 Gateway Instance 2<br/>:8080]:::gateway
        G3[🚀 Gateway Instance 3<br/>:8080]:::gateway
        
        %% 4. Centralized State (Redis)
        Redis[(📕 Redis State<br/>:6379)]:::state
        
        %% 5. Backend Service
        DummyAPI[📦 Dummy Backend API<br/>:9090]:::backend
    end

    %% --- Defining Connections ---

    %% Client traffic to entry point
    Client -->|HTTP Requests| Nginx

    %% Load Balancer Distribution
    Nginx ==>|Proxy Pass| G1
    Nginx ==>|Proxy Pass| G2
    Nginx ==>|Proxy Pass| G3

    %% Inter-Node Communication (Syncing State)
    G1 <-.->|Atomic Lua Eval| Redis
    G2 <-.->|Atomic Lua Eval| Redis
    G3 <-.->|Atomic Lua Eval| Redis

    %% Fail-Open/Resilience Path
    Redis -.->|If Connection Fails| FailOpen[Warning Log & Allow Request]

    %% Final Proxying to Backend
    G1 --->|Valid Request| DummyAPI
    G2 --->|Valid Request| DummyAPI
    G3 --->|Valid Request| DummyAPI

    %% Define a legend/key
    subgraph "Key"
        direction LR
        K1[==> Traffic]<-->K2[<--.--> Global State Sync]
    end

# Muxer

Muxer is a high-performance, clustered HTTP reverse proxy and request multiplexer built using **Node.js**, **TypeScript**, and **Express**. It allows distributing traffic across multiple upstream servers based on customizable path routing rules, leveraging Node.js's native `cluster` module to scale across multiple CPU cores.

---

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Project Structure](#project-structure)
- [Configuration](#configuration)
  - [Schema Overview](#schema-overview)
  - [Example `config.yaml`](#example-configyaml)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
  - [Scripts](#scripts)
- [Current Limitations & Future Scope](#current-limitations--future-scope)
- [License](#license)

---

## Features

- 🚀 **Clustered Architecture**: Spawns multiple worker processes (utilizing `node:cluster`) to handle incoming traffic, allowing full utilization of multi-core processors.
- ⚙️ **YAML Configuration**: Easily configure ports, workers, upstreams, headers, and routing paths via a single `config.yaml` file.
- 🛡️ **Runtime Config Validation**: Powered by **Zod** to validate configuration schemas at startup, preventing misconfigured environments from running.
- 🗺️ **Path-Based Routing**: Map incoming request paths to specific upstream server clusters.

---

## Architecture

Muxer operates under a **Master-Worker (Primary-Replica)** model:

```mermaid
graph TD
    Client[Client Request] -->|HTTP| Master[Master Process]
    subgraph Cluster Workers
        Master -->|Round-Robin / Random| Worker1[Worker Node 1]
        Master -->|Round-Robin / Random| Worker2[Worker Node 2]
        Master -->|Round-Robin / Random| WorkerN[Worker Node N]
    end
    Worker1 -->|Proxy GET| Upstream1[Upstream Server 1]
    Worker2 -->|Proxy GET| Upstream2[Upstream Server 2]
```

### 1. Master Process (Primary)
- Listens on the configured port.
- Forks the specified number of worker processes.
- Receives client HTTP requests and forwards them to a randomly selected worker node.
- Waits for the response from the worker node and returns it back to the client.

### 2. Worker Node (Replica)
- Runs in an isolated process.
- Receives request payloads from the Master process.
- Matches the request URL path to the defined routing rules.
- Resolves the target upstream server and performs a proxy request.
- Sends the response payload back to the Master process.

---

## Project Structure

```text
├── src/
│   ├── config-schema.ts   # Zod schema definitions for the config.yaml file
│   ├── config.ts          # YAML file parser and schema validation logic
│   ├── index.ts           # Entry point; CLI arguments parsing and server initialization
│   ├── server-schema.ts   # Zod schema definitions for Master-Worker IPC messages
│   └── server.ts          # Cluster management and HTTP proxy routing implementation
├── config.yaml            # Server configuration (listening port, upstreams, rules, headers)
├── package.json           # Dependencies and scripts definitions
├── tsconfig.json          # TypeScript compiler configuration
└── README.md              # Project documentation
```

---

## Configuration

Muxer uses a Zod schema to validate the structure of `config.yaml` at runtime.

### Schema Overview

- **`server.listen`** (`number`, Required): Port on which the proxy server will listen.
- **`server.workers`** (`number`, Optional): Number of worker nodes to fork. Defaults to the number of CPU cores.
- **`server.upstreams`** (`array`, Required): List of target servers.
  - `id` (`string`): Unique identifier of the upstream.
  - `url` (`string`): The address of the upstream (e.g., `https://jsonplaceholder.typicode.com`).
- **`server.headers`** (`array`, Optional): Array of headers to inject into requests.
  - `key` (`string`): Header name.
  - `value` (`string`): Header value (supports `$ip` parameter injection).
- **`server.rules`** (`array`, Required): Path-based routing instructions.
  - `path` (`string`): Request URL path to match.
  - `upstreams` (`array` of `string`s): List of upstream IDs assigned to handle this path.

### Example `config.yaml`

```yaml
server:
  listen: 8080
  workers: 4
   
  upstreams:
    - id: node1
      url: https://jsonplaceholder.typicode.com

    - id: node2
      url: http://localhost:8002

  headers:
    - key: x-forward-forward
      value: '$ip'
    - key: Authorization
      value: 'Bearer xyz'  

  rules:
    - path: /
      upstreams: 
        - node1
        - node2

    - path: /admin
      upstreams: 
        - node2    

    - path: /todos
      upstreams:
        - node1    
```

---

## Getting Started

### Prerequisites

- Node.js (v18.x or above recommended)
- npm or yarn

### Installation

1. Clone the repository and navigate to the project directory:
   ```bash
   git clone <repository-url>
   cd Muxer
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

### Scripts

The project includes several npm scripts for running and building the application:

#### Run in Development Mode
Starts the TypeScript compiler in watch mode and automatically reloads the server on changes:
```bash
npm run dev
```

#### Build for Production
Compiles TypeScript files into JavaScript in the `dist` directory:
```bash
npm run build
```

#### Run in Production Mode
Runs the compiled server using the default configuration file:
```bash
npm start
```
To run with a custom configuration file path:
```bash
node dist/index.js --config /path/to/custom-config.yaml
```

---

## Current Limitations & Future Scope

This is a functional prototype of a request multiplexer. There are a few limitations in the current implementation that could be improved:

1. **Header Injection**: While `server.headers` can be specified in the configuration, they are not currently injected into proxy requests made to upstream targets.
2. **Upstream Load Balancing**: For rules with multiple upstreams, the worker currently defaults to the first upstream in the list (`rule.upstreams[0]`). Dynamic balancing (e.g., Round-Robin, Least Connections) among the list of upstreams has not yet been implemented.
3. **IPC Request/Response Coordination**: The Master-Worker message exchange uses `worker.once('message')` without a request identifier. Under high concurrent traffic, responses could be interchanged or returned to incorrect clients. Implementing unique correlation IDs for messages is recommended.
4. **HTTPS Routing & Dynamic Ports**: The worker's proxy client is currently hardcoded to use Node's `https` module on port `443` regardless of the upstream URL configuration scheme.

---

## License

This project is licensed under the ISC License.

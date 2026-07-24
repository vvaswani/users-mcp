# Users MCP Server

This repository accompanies the blog post on migrating MCP servers from the session-based model introduced in MCP 2025-11-25 to the new stateless model in MCP 2026-07-28.

The repository contains two branches for the same PostgreSQL-backed MCP server:

* `mcp-2025-11-25`: A stateful server built with the MCP TypeScript SDK v1.29, using `StreamableHTTPServerTransport` and `Mcp-Session-Id` and matching the MCP 2025-11-25 specification.
* `mcp-2026-07-28`: A stateless server built with the MCP TypeScript SDK v2.0-beta, using `createMcpHandler()` and matching the MCP 2026-07-28 specification.

Both implementations expose the same tools and database schema, making it easy to compare the code and understand the migration.

## Setup

### PostgreSQL

Both servers require a PostgreSQL database.

Start one locally with Docker:

```bash
docker run -d \
  --name postgres \
  -e POSTGRES_DB=mydb \
  -e POSTGRES_PASSWORD=postgres \
  -p 5432:5432 \
  postgres:15
```

Create the schema and insert some sample data by running the following SQL:

```sql
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    email VARCHAR(255) UNIQUE,
    created_at TIMESTAMP DEFAULT NOW()
);

INSERT INTO users (name, email)
VALUES
    ('Alice', 'alice@example.com'),
    ('Bob', 'bob@example.com')
ON CONFLICT (email) DO NOTHING;
```

### MCP Server

Install dependencies:

```bash
bun install
```

## Usage

Set the connection string:

```bash
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/mydb
```

Start the server:

```bash
bun server.ts
```

The server listens on:

```
http://localhost:3000/mcp
```

Switch between the two branches to compare the implementations side by side.

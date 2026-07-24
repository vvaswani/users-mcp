import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { toNodeHandler } from '@modelcontextprotocol/node';
import express, { Request, Response } from 'express';
import cors from 'cors';
import pg from 'pg';
import * as z from 'zod';

const { Pool } = pg;
const dbPool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgres://localhost/mydb',
});

function createMcpServer(): McpServer {
  const server = new McpServer({
    name: 'users-mcp',
    version: '1.0.0',
  });

  server.registerTool(
    'list-users',
    {
      description: 'List all users',
      inputSchema: z.object({}),
    },
    async () => {
      const result = await dbPool.query(
        'SELECT id, email FROM users ORDER BY id'
      );
      return {
        content: [{ type: 'text', text: JSON.stringify(result.rows, null, 2) }],
      };
    }
  );

  server.registerTool(
    'get-user-by-id',
    {
      description: 'Get user details by ID',
      inputSchema: z.object({
        id: z.number().int(),
      }),
    },
    async ({ id }) => {
      const res = await dbPool.query('SELECT * FROM users WHERE id = $1', [id]);
      if (res.rows.length === 0) {
        return {
          content: [{ type: 'text', text: `User with ID ${id} not found` }],
        };
      }
      return {
        content: [{ type: 'text', text: JSON.stringify(res.rows[0] || {}) }],
      };
    }
  );

  server.registerTool(
    'create-user',
    {
      description: 'Create a new user',
      inputSchema: z.object({
        email: z.email(),
        name: z.string(),
      }),
    },
    async ({ email, name }) => {
      const res = await dbPool.query(
        'INSERT INTO users (email, name) VALUES ($1, $2) RETURNING id',
        [email, name]
      );
      const id = res.rows[0].id;
      return {
        content: [{ type: 'text', text: `Created user with ID: ${id}` }],
      };
    }
  );

  server.registerTool(
    'delete-user',
    {
      description: 'Delete user by ID',
      inputSchema: z.object({
        id: z.number().int(),
      }),
    },
    async ({ id }) => {
      const res = await dbPool.query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
      const deleted = (res.rowCount ?? 0) > 0;
      return {
        content: [
          {
            type: 'text',
            text: deleted
              ? `Deleted user with ID ${id}`
              : `User with ID ${id} not found`,
          },
        ],
      };
    }
  );


  return server;
}

async function main() {
  const port = parseInt(process.env.PORT || '3000', 10);

  const app = express();

  const mcpHandler = createMcpHandler(createMcpServer, {
    // change to 'reject' to block legacy clients
    legacy: 'stateless',
  });
  const nodeHandler = toNodeHandler(mcpHandler);

  // CORS configuration
  app.use(
    cors({
      origin: '*',
      allowedHeaders: [
        'Content-Type',
        'Mcp-Method',
        'Mcp-Name',
        'Mcp-Session-Id',
        'Mcp-Param-ProtocolVersion',
        'Authorization',
      ],
      exposedHeaders: [
        'Mcp-Method',
        'Mcp-Name',
        'Mcp-Session-Id',
      ],
    })
  );

  app.all('/mcp', async (req: Request, res: Response) => {
    try {
      await nodeHandler(req, res);
    } catch (error) {
      console.error('[mcp-error]', error);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: { code: -32603, message: 'Internal Server Error' },
          id: req.body?.id || null,
        });
      }
    }
  });

  app.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', protocol: 'Streamable HTTP, MCP 2026-07-28' });
  });

  app.listen(port, '0.0.0.0', () => {
    console.error(`[server] MCP Server listening at http://0.0.0.0:${port}/mcp`);
  });
}

main().catch(console.error);

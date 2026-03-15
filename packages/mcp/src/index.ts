#!/usr/bin/env node
console.log = console.error;

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createTedifyMcpServer } from './server.js';

async function main(): Promise<void> {
  const { server } = await createTedifyMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[tedify-mcp] Server started on stdio');
}

main().catch((err) => {
  console.error('[tedify-mcp] Fatal error:', err);
  process.exit(1);
});

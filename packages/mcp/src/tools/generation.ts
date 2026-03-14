/**
 * Generation MCP tools registration.
 *
 * Registers 1 generation tool on the McpServer:
 * generate_manifest
 */

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Database, StorageAdapter } from '@tedify/core';

export function registerGenerationTools(
  _server: McpServer,
  _db: Database,
  _storage: StorageAdapter,
): void {
  // Stub -- implemented in Task 2
}

/**
 * Slide MCP tools registration.
 *
 * Registers 4 slide tools on the McpServer:
 * create_slide, update_slide, delete_slide, list_slides
 */

import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { Database, StorageAdapter } from '@tedify/core';

export function registerSlideTools(
  _server: McpServer,
  _db: Database,
  _storage: StorageAdapter,
): void {
  // Stub -- implemented in Task 2
}

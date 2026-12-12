import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { registerProjectTools } from './tools/projectTools.js';
import { registerTaskTools } from './tools/taskTools.js';
import { registerDashboardTools } from './tools/dashboardTools.js';
import { registerTeamTools } from './tools/teamTools.js';

export function createTaskFlowMcpServer({ userId, services }) {
  if (!userId) {
    throw new Error('Authenticated userId is required to create an MCP server instance.');
  }

  const server = new McpServer(
    {
      name: 'taskflow-mcp-server',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  registerProjectTools(server, userId, services);
  registerTaskTools(server, userId, services);
  registerDashboardTools(server, userId, services);
  registerTeamTools(server, userId, services);

  return server;
}

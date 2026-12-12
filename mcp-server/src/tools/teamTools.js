import { withToolErrorHandling } from '../utils/toolResponse.js';

export function registerTeamTools(server, userId, services) {
  const { teamService } = services;

  server.registerTool(
    'get_team_members',
    {
      title: 'Get Team Members',
      description:
        'List all team members in the authenticated user workspace along with their assigned and completed task counts.',
      inputSchema: {},
    },
    withToolErrorHandling(async () => {
      const members = await teamService.listTeamMembers(userId);
      return {
        count: members.length,
        members,
      };
    })
  );
}

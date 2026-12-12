import { withToolErrorHandling } from '../utils/toolResponse.js';

export function registerDashboardTools(server, userId, services) {
  const { analyticsService } = services;

  server.registerTool(
    'get_dashboard_summary',
    {
      title: 'Get Dashboard Summary',
      description:
        'Get the authenticated user dashboard summary: total projects, total/completed/pending/overdue tasks, overall completion percentage, project progress, upcoming deadlines, and recent activities.',
      inputSchema: {},
    },
    withToolErrorHandling(async () => {
      return analyticsService.getDashboardSummary(userId);
    })
  );
}

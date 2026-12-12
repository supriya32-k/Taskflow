import { z } from 'zod';
import { withToolErrorHandling } from '../utils/toolResponse.js';

const PRIORITY_ENUM = z.enum(['Low', 'Medium', 'High', 'Critical']);
const PROJECT_STATUS_ENUM = z.enum(['Planning', 'In Progress', 'On Hold', 'Completed']);

export function registerProjectTools(server, userId, services) {
  const { projectService } = services;

  server.registerTool(
    'create_project',
    {
      title: 'Create Project',
      description:
        'Create a new project in TaskFlow for the authenticated user. Returns the created project including its ID.',
      inputSchema: {
        project_name: z
          .string()
          .trim()
          .min(2, 'Project name must be at least 2 characters')
          .max(140)
          .describe('Name of the project (e.g., "Website Redesign")'),
        description: z
          .string()
          .max(2000)
          .optional()
          .describe('Detailed description of the project'),
        start_date: z
          .string()
          .optional()
          .describe('Project start date in YYYY-MM-DD or ISO-8601 format'),
        deadline: z
          .string()
          .optional()
          .describe('Project deadline in YYYY-MM-DD or ISO-8601 format'),
        priority: PRIORITY_ENUM.optional().describe(
          'Priority level: Low, Medium, High, or Critical'
        ),
        status: PROJECT_STATUS_ENUM.optional().describe(
          'Initial status: Planning, In Progress, On Hold, or Completed'
        ),
      },
    },
    withToolErrorHandling(async (args) => {
      const project = await projectService.createProject(userId, args, { source: 'mcp' });
      return {
        message: `Project "${project.name}" created successfully.`,
        project,
      };
    })
  );

  server.registerTool(
    'list_projects',
    {
      title: 'List Projects',
      description:
        'List all projects owned by the authenticated user, optionally filtered by status, with task counts and completion progress.',
      inputSchema: {
        status: PROJECT_STATUS_ENUM.optional().describe(
          'Optional filter by project status (Planning, In Progress, On Hold, Completed)'
        ),
      },
    },
    withToolErrorHandling(async ({ status }) => {
      const projects = await projectService.listProjects(userId, { status });
      return {
        count: projects.length,
        projects,
      };
    })
  );

  server.registerTool(
    'get_project_details',
    {
      title: 'Get Project Details',
      description:
        'Get detailed information about a specific project along with all of its tasks and progress metrics.',
      inputSchema: {
        project_id: z
          .string()
          .trim()
          .min(1, 'project_id is required')
          .describe('The MongoDB ID of the project'),
      },
    },
    withToolErrorHandling(async ({ project_id }) => {
      return projectService.getProjectDetails(userId, project_id);
    })
  );

  server.registerTool(
    'update_project',
    {
      title: 'Update Project',
      description:
        'Update an existing project (name, description, start_date, deadline, priority, status, or progress).',
      inputSchema: {
        project_id: z
          .string()
          .trim()
          .min(1, 'project_id is required')
          .describe('The MongoDB ID of the project to update'),
        project_name: z
          .string()
          .trim()
          .min(2)
          .max(140)
          .optional()
          .describe('Updated project name'),
        name: z
          .string()
          .trim()
          .min(2)
          .max(140)
          .optional()
          .describe('Alias for project_name'),
        description: z.string().max(2000).optional().describe('Updated project description'),
        start_date: z
          .string()
          .optional()
          .describe('Updated start date (YYYY-MM-DD or ISO-8601)'),
        deadline: z
          .string()
          .nullable()
          .optional()
          .describe('Updated deadline (YYYY-MM-DD, ISO-8601, or null to clear)'),
        priority: PRIORITY_ENUM.optional().describe('Updated priority'),
        status: PROJECT_STATUS_ENUM.optional().describe('Updated status'),
        progress: z
          .number()
          .min(0)
          .max(100)
          .optional()
          .describe('Completion percentage from 0 to 100'),
      },
    },
    withToolErrorHandling(async ({ project_id, ...updates }) => {
      const project = await projectService.updateProject(userId, project_id, updates, {
        source: 'mcp',
      });
      return {
        message: `Project "${project.name}" updated successfully.`,
        project,
      };
    })
  );

  server.registerTool(
    'delete_project',
    {
      title: 'Delete Project',
      description:
        'Permanently delete a project and all tasks belonging to it. Only affects projects owned by the authenticated user.',
      inputSchema: {
        project_id: z
          .string()
          .trim()
          .min(1, 'project_id is required')
          .describe('The MongoDB ID of the project to delete'),
      },
    },
    withToolErrorHandling(async ({ project_id }) => {
      const result = await projectService.deleteProject(userId, project_id, {
        source: 'mcp',
      });
      return {
        message: `Project "${result.projectName}" and ${result.deletedTasksCount} task(s) deleted.`,
        ...result,
      };
    })
  );
}

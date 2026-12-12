import { z } from 'zod';
import { withToolErrorHandling } from '../utils/toolResponse.js';

const TASK_PRIORITY_ENUM = z.enum(['Low', 'Medium', 'High', 'Critical']);
const TASK_STATUS_ENUM = z.enum(['To Do', 'In Progress', 'Review', 'Completed']);

export function registerTaskTools(server, userId, services) {
  const { taskService } = services;

  server.registerTool(
    'create_task',
    {
      title: 'Create Task',
      description:
        'Create a new task inside a project and automatically recalculate project progress.',
      inputSchema: {
        project_id: z
          .string()
          .trim()
          .min(1, 'project_id is required')
          .describe('MongoDB ID of the project this task belongs to'),
        title: z
          .string()
          .trim()
          .min(2, 'Task title must be at least 2 characters')
          .max(200)
          .describe('Title of the task (e.g., "Design Homepage")'),
        description: z.string().max(2000).optional().describe('Detailed description of the task'),
        assignee: z
          .string()
          .optional()
          .describe('Team member ID, full name, or email to assign the task to'),
        priority: TASK_PRIORITY_ENUM.optional().describe(
          'Task priority: Low, Medium, High, or Critical'
        ),
        deadline: z
          .string()
          .optional()
          .describe('Task deadline in YYYY-MM-DD or ISO-8601 format'),
        status: TASK_STATUS_ENUM.optional().describe(
          'Initial status: To Do, In Progress, Review, or Completed'
        ),
      },
    },
    withToolErrorHandling(async (args) => {
      const task = await taskService.createTask(userId, args, { source: 'mcp' });
      return {
        message: `Task "${task.title}" created successfully.`,
        task,
      };
    })
  );

  server.registerTool(
    'list_tasks',
    {
      title: 'List Tasks',
      description:
        'List tasks belonging to the authenticated user with optional filtering by project_id, status, priority, and assignee.',
      inputSchema: {
        project_id: z.string().optional().describe('Optional project ID filter'),
        status: TASK_STATUS_ENUM.optional().describe('Optional task status filter'),
        priority: TASK_PRIORITY_ENUM.optional().describe('Optional task priority filter'),
        assignee: z
          .string()
          .optional()
          .describe('Optional team member ID, name, or email filter'),
      },
    },
    withToolErrorHandling(async (filters) => {
      const tasks = await taskService.listTasks(userId, filters);
      return {
        count: tasks.length,
        tasks,
      };
    })
  );

  server.registerTool(
    'update_task',
    {
      title: 'Update Task',
      description:
        'Update any fields of an existing task (title, description, project_id, assignee, priority, status, deadline).',
      inputSchema: {
        task_id: z
          .string()
          .trim()
          .min(1, 'task_id is required')
          .describe('MongoDB ID of the task to update'),
        title: z.string().trim().min(2).max(200).optional().describe('Updated task title'),
        description: z.string().max(2000).optional().describe('Updated task description'),
        project_id: z.string().optional().describe('Move task to another project ID'),
        assignee: z
          .string()
          .nullable()
          .optional()
          .describe('Team member ID, name, email, or null to unassign'),
        priority: TASK_PRIORITY_ENUM.optional().describe('Updated task priority'),
        status: TASK_STATUS_ENUM.optional().describe('Updated task status'),
        deadline: z
          .string()
          .nullable()
          .optional()
          .describe('Updated deadline (YYYY-MM-DD, ISO-8601, or null to clear)'),
      },
    },
    withToolErrorHandling(async ({ task_id, ...updates }) => {
      const task = await taskService.updateTask(userId, task_id, updates, { source: 'mcp' });
      return {
        message: `Task "${task.title}" updated successfully.`,
        task,
      };
    })
  );

  server.registerTool(
    'delete_task',
    {
      title: 'Delete Task',
      description:
        'Delete a task by its ID and recalculate the parent project completion percentage.',
      inputSchema: {
        task_id: z
          .string()
          .trim()
          .min(1, 'task_id is required')
          .describe('MongoDB ID of the task to delete'),
      },
    },
    withToolErrorHandling(async ({ task_id }) => {
      const result = await taskService.deleteTask(userId, task_id, { source: 'mcp' });
      return {
        message: `Task "${result.title}" deleted successfully.`,
        ...result,
      };
    })
  );

  server.registerTool(
    'assign_task',
    {
      title: 'Assign Task',
      description: 'Assign a task to a team member by their team member ID (or name/email).',
      inputSchema: {
        task_id: z
          .string()
          .trim()
          .min(1, 'task_id is required')
          .describe('MongoDB ID of the task'),
        assignee_id: z
          .string()
          .trim()
          .min(1, 'assignee_id is required')
          .describe('Team member MongoDB ID (or name/email) to assign the task to'),
      },
    },
    withToolErrorHandling(async ({ task_id, assignee_id }) => {
      const task = await taskService.assignTask(userId, task_id, assignee_id, {
        source: 'mcp',
      });
      return {
        message: `Task "${task.title}" assigned to ${task.assigneeId?.name || assignee_id}.`,
        task,
      };
    })
  );

  server.registerTool(
    'update_task_status',
    {
      title: 'Update Task Status',
      description:
        'Update a task status (To Do, In Progress, Review, Completed) and recalculate project progress.',
      inputSchema: {
        task_id: z
          .string()
          .trim()
          .min(1, 'task_id is required')
          .describe('MongoDB ID of the task'),
        status: TASK_STATUS_ENUM.describe(
          'New task status: To Do, In Progress, Review, or Completed'
        ),
      },
    },
    withToolErrorHandling(async ({ task_id, status }) => {
      const task = await taskService.updateTaskStatus(userId, task_id, status, {
        source: 'mcp',
      });
      return {
        message: `Task "${task.title}" status updated to "${task.status}".`,
        task,
      };
    })
  );

  server.registerTool(
    'get_overdue_tasks',
    {
      title: 'Get Overdue Tasks',
      description:
        'Retrieve all incomplete tasks whose deadline has passed, optionally filtered by project_id.',
      inputSchema: {
        project_id: z
          .string()
          .optional()
          .describe('Optional project ID to filter overdue tasks'),
      },
    },
    withToolErrorHandling(async ({ project_id }) => {
      const tasks = await taskService.getOverdueTasks(userId, { projectId: project_id });
      return {
        count: tasks.length,
        tasks,
      };
    })
  );
}

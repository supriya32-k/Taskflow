import { Task, TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import { Project } from '../models/Project.js';
import { ApiError } from '../utils/ApiError.js';
import { assertValidObjectId, parseOptionalDate } from '../utils/helpers.js';
import { recalculateProjectProgress } from './projectService.js';
import { resolveTeamMember } from './teamService.js';
import { logActivity } from './activityService.js';

const PRIORITY_WEIGHT = {
  Low: 1,
  Medium: 2,
  High: 3,
  Critical: 4,
};

const STATUS_WEIGHT = {
  'To Do': 1,
  'In Progress': 2,
  Review: 3,
  Completed: 4,
};

async function populateTask(taskId, userId) {
  return Task.findOne({ _id: taskId, userId })
    .populate('projectId', 'name status priority')
    .populate('assigneeId', 'name email role')
    .lean();
}

export async function createTask(userId, input, { source = 'web' } = {}) {
  const rawProjectId = input.projectId ?? input.project_id;
  const projectId = assertValidObjectId(rawProjectId, 'project_id');

  const project = await Project.findOne({ _id: projectId, userId });
  if (!project) {
    throw new ApiError(404, `Project not found with ID "${rawProjectId}".`);
  }

  const title = (input.title ?? '').trim();
  if (!title || title.length < 2) {
    throw new ApiError(400, 'Task title must be at least 2 characters.');
  }

  const priority = input.priority || 'Medium';
  if (!TASK_PRIORITIES.includes(priority)) {
    throw new ApiError(
      400,
      `Invalid priority "${priority}". Must be one of: ${TASK_PRIORITIES.join(', ')}.`
    );
  }

  const status = input.status || 'To Do';
  if (!TASK_STATUSES.includes(status)) {
    throw new ApiError(
      400,
      `Invalid status "${status}". Must be one of: ${TASK_STATUSES.join(', ')}.`
    );
  }

  const rawAssignee = input.assigneeId ?? input.assignee;
  const resolvedMember = await resolveTeamMember(userId, rawAssignee);
  const deadline = parseOptionalDate(input.deadline, 'deadline') ?? null;

  const task = await Task.create({
    userId,
    projectId: project._id,
    title,
    description: (input.description ?? '').trim(),
    assigneeId: resolvedMember ? resolvedMember._id : null,
    priority,
    status,
    deadline,
  });

  await recalculateProjectProgress(userId, project._id);

  await logActivity({
    userId,
    action: 'TASK_CREATED',
    description: `Created task "${task.title}" in project "${project.name}"`,
    source,
    relatedProjectId: project._id,
    relatedTaskId: task._id,
  });

  return populateTask(task._id, userId);
}

export async function listTasks(userId, filters = {}) {
  const query = { userId };

  const rawProjectId = filters.projectId ?? filters.project_id;
  if (rawProjectId) {
    query.projectId = assertValidObjectId(rawProjectId, 'project_id');
  }

  if (filters.status) {
    if (!TASK_STATUSES.includes(filters.status)) {
      throw new ApiError(
        400,
        `Invalid task status "${filters.status}". Must be one of: ${TASK_STATUSES.join(', ')}.`
      );
    }
    query.status = filters.status;
  }

  if (filters.priority) {
    if (!TASK_PRIORITIES.includes(filters.priority)) {
      throw new ApiError(
        400,
        `Invalid task priority "${filters.priority}". Must be one of: ${TASK_PRIORITIES.join(', ')}.`
      );
    }
    query.priority = filters.priority;
  }

  const rawAssignee = filters.assigneeId ?? filters.assignee;
  if (rawAssignee) {
    const member = await resolveTeamMember(userId, rawAssignee);
    query.assigneeId = member._id;
  }

  if (filters.overdue === true || filters.overdue === 'true') {
    query.status = { $ne: 'Completed' };
    query.deadline = { $lt: new Date(), $ne: null };
  }

  if (filters.search && String(filters.search).trim()) {
    const regex = new RegExp(
      String(filters.search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
    query.$or = [{ title: regex }, { description: regex }];
  }

  const tasks = await Task.find(query)
    .populate('projectId', 'name status priority')
    .populate('assigneeId', 'name email role')
    .sort({ createdAt: -1 })
    .lean();

  const sortBy = filters.sortBy || 'createdAt';
  const dir = filters.sortOrder === 'asc' ? 1 : -1;

  if (sortBy === 'priority') {
    tasks.sort((a, b) => (PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]) * dir);
  } else if (sortBy === 'status') {
    tasks.sort((a, b) => (STATUS_WEIGHT[a.status] - STATUS_WEIGHT[b.status]) * dir);
  } else if (sortBy === 'deadline') {
    tasks.sort((a, b) => {
      if (!a.deadline && !b.deadline) return 0;
      if (!a.deadline) return 1;
      if (!b.deadline) return -1;
      return (new Date(a.deadline) - new Date(b.deadline)) * dir;
    });
  } else if (sortBy === 'createdAt' && dir === 1) {
    tasks.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  }

  return tasks;
}

export async function getTaskById(userId, taskId) {
  const validId = assertValidObjectId(taskId, 'task_id');
  const task = await populateTask(validId, userId);
  if (!task) {
    throw new ApiError(404, `Task not found with ID "${taskId}".`);
  }
  return task;
}

export async function updateTask(userId, taskId, input, { source = 'web' } = {}) {
  const validId = assertValidObjectId(taskId, 'task_id');
  const task = await Task.findOne({ _id: validId, userId });
  if (!task) {
    throw new ApiError(404, `Task not found with ID "${taskId}".`);
  }

  const previousProjectId = task.projectId.toString();

  if (input.title !== undefined) {
    const trimmed = String(input.title).trim();
    if (trimmed.length < 2) {
      throw new ApiError(400, 'Task title must be at least 2 characters.');
    }
    task.title = trimmed;
  }

  if (input.description !== undefined) {
    task.description = String(input.description).trim();
  }

  const nextProjectId = input.projectId ?? input.project_id;
  if (nextProjectId !== undefined) {
    const validProjectId = assertValidObjectId(nextProjectId, 'project_id');
    const targetProject = await Project.findOne({ _id: validProjectId, userId });
    if (!targetProject) {
      throw new ApiError(404, `Target project not found with ID "${nextProjectId}".`);
    }
    task.projectId = targetProject._id;
  }

  if (input.priority !== undefined) {
    if (!TASK_PRIORITIES.includes(input.priority)) {
      throw new ApiError(
        400,
        `Invalid priority "${input.priority}". Must be one of: ${TASK_PRIORITIES.join(', ')}.`
      );
    }
    task.priority = input.priority;
  }

  if (input.status !== undefined) {
    if (!TASK_STATUSES.includes(input.status)) {
      throw new ApiError(
        400,
        `Invalid status "${input.status}". Must be one of: ${TASK_STATUSES.join(', ')}.`
      );
    }
    task.status = input.status;
  }

  if (input.deadline !== undefined) {
    task.deadline = parseOptionalDate(input.deadline, 'deadline');
  }

  const nextAssignee =
    input.assigneeId !== undefined ? input.assigneeId : input.assignee;
  if (nextAssignee !== undefined) {
    const member = await resolveTeamMember(userId, nextAssignee);
    task.assigneeId = member ? member._id : null;
  }

  await task.save();

  await recalculateProjectProgress(userId, task.projectId);
  if (previousProjectId !== task.projectId.toString()) {
    await recalculateProjectProgress(userId, previousProjectId);
  }

  await logActivity({
    userId,
    action: 'TASK_UPDATED',
    description: `Updated task "${task.title}"`,
    source,
    relatedProjectId: task.projectId,
    relatedTaskId: task._id,
  });

  return populateTask(task._id, userId);
}

export async function assignTask(userId, taskId, assigneeInput, { source = 'web' } = {}) {
  const validId = assertValidObjectId(taskId, 'task_id');
  const task = await Task.findOne({ _id: validId, userId });
  if (!task) {
    throw new ApiError(404, `Task not found with ID "${taskId}".`);
  }

  const member = await resolveTeamMember(userId, assigneeInput);
  task.assigneeId = member ? member._id : null;
  await task.save();

  await logActivity({
    userId,
    action: 'TASK_ASSIGNED',
    description: member
      ? `Assigned task "${task.title}" to ${member.name}`
      : `Unassigned task "${task.title}"`,
    source,
    relatedProjectId: task.projectId,
    relatedTaskId: task._id,
  });

  return populateTask(task._id, userId);
}

export async function updateTaskStatus(userId, taskId, status, { source = 'web' } = {}) {
  const validId = assertValidObjectId(taskId, 'task_id');
  if (!TASK_STATUSES.includes(status)) {
    throw new ApiError(
      400,
      `Invalid status "${status}". Must be one of: ${TASK_STATUSES.join(', ')}.`
    );
  }

  const task = await Task.findOne({ _id: validId, userId });
  if (!task) {
    throw new ApiError(404, `Task not found with ID "${taskId}".`);
  }

  const previousStatus = task.status;
  task.status = status;
  await task.save();

  await recalculateProjectProgress(userId, task.projectId);

  await logActivity({
    userId,
    action: 'TASK_STATUS_CHANGED',
    description: `Changed status of "${task.title}" from "${previousStatus}" to "${status}"`,
    source,
    relatedProjectId: task.projectId,
    relatedTaskId: task._id,
  });

  return populateTask(task._id, userId);
}

export async function deleteTask(userId, taskId, { source = 'web' } = {}) {
  const validId = assertValidObjectId(taskId, 'task_id');
  const task = await Task.findOneAndDelete({ _id: validId, userId });
  if (!task) {
    throw new ApiError(404, `Task not found with ID "${taskId}".`);
  }

  await recalculateProjectProgress(userId, task.projectId);

  await logActivity({
    userId,
    action: 'TASK_DELETED',
    description: `Deleted task "${task.title}"`,
    source,
    relatedProjectId: task.projectId,
  });

  return {
    deletedTaskId: task._id.toString(),
    title: task.title,
    projectId: task.projectId.toString(),
  };
}

export async function getOverdueTasks(userId, { projectId } = {}) {
  const query = {
    userId,
    status: { $ne: 'Completed' },
    deadline: { $lt: new Date(), $ne: null },
  };

  if (projectId) {
    const validProjectId = assertValidObjectId(projectId, 'project_id');
    const project = await Project.findOne({ _id: validProjectId, userId }).lean();
    if (!project) {
      throw new ApiError(404, `Project not found with ID "${projectId}".`);
    }
    query.projectId = validProjectId;
  }

  return Task.find(query)
    .populate('projectId', 'name status priority')
    .populate('assigneeId', 'name email role')
    .sort({ deadline: 1 })
    .lean();
}

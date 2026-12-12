import { Project, PROJECT_PRIORITIES, PROJECT_STATUSES } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { ApiError } from '../utils/ApiError.js';
import { assertValidObjectId, parseOptionalDate } from '../utils/helpers.js';
import { logActivity } from './activityService.js';

export async function recalculateProjectProgress(userId, projectId) {
  const project = await Project.findOne({ _id: projectId, userId });
  if (!project) return null;

  const tasks = await Task.find({ userId, projectId }).select('status').lean();
  if (tasks.length === 0) {
    if (project.status === 'Completed') {
      project.progress = 100;
      await project.save();
    }
    return project;
  }

  const completedCount = tasks.filter((t) => t.status === 'Completed').length;
  const computedProgress = Math.round((completedCount / tasks.length) * 100);
  project.progress = computedProgress;

  if (computedProgress === 100) {
    project.status = 'Completed';
  } else if (project.status === 'Completed' && computedProgress < 100) {
    project.status = 'In Progress';
  }

  await project.save();
  return project;
}

export async function createProject(userId, input, { source = 'web' } = {}) {
  const name = (input.name ?? input.project_name ?? '').trim();
  if (!name || name.length < 2) {
    throw new ApiError(400, 'Project name must be at least 2 characters.');
  }

  const priority = input.priority || 'Medium';
  if (!PROJECT_PRIORITIES.includes(priority)) {
    throw new ApiError(
      400,
      `Invalid priority "${priority}". Must be one of: ${PROJECT_PRIORITIES.join(', ')}.`
    );
  }

  const status = input.status || 'Planning';
  if (!PROJECT_STATUSES.includes(status)) {
    throw new ApiError(
      400,
      `Invalid status "${status}". Must be one of: ${PROJECT_STATUSES.join(', ')}.`
    );
  }

  const startDate = parseOptionalDate(input.startDate ?? input.start_date, 'start date') ?? new Date();
  const deadline = parseOptionalDate(input.deadline, 'deadline') ?? null;

  const project = await Project.create({
    userId,
    name,
    description: (input.description ?? '').trim(),
    startDate,
    deadline,
    priority,
    status,
    progress: status === 'Completed' ? 100 : 0,
  });

  await logActivity({
    userId,
    action: 'PROJECT_CREATED',
    description: `Created project "${project.name}"`,
    source,
    relatedProjectId: project._id,
  });

  return {
    ...project.toObject(),
    totalTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
  };
}

export async function listProjects(userId, { status, search } = {}) {
  const query = { userId };

  if (status) {
    if (!PROJECT_STATUSES.includes(status)) {
      throw new ApiError(
        400,
        `Invalid project status "${status}". Must be one of: ${PROJECT_STATUSES.join(', ')}.`
      );
    }
    query.status = status;
  }

  if (search && String(search).trim()) {
    const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [{ name: regex }, { description: regex }];
  }

  const projects = await Project.find(query).sort({ createdAt: -1 }).lean();
  if (projects.length === 0) return [];

  const projectIds = projects.map((p) => p._id);
  const now = new Date();

  const stats = await Task.aggregate([
    { $match: { userId: projects[0].userId, projectId: { $in: projectIds } } },
    {
      $group: {
        _id: '$projectId',
        totalTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
        },
        overdueTasks: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ['$status', 'Completed'] },
                  { $ne: ['$deadline', null] },
                  { $lt: ['$deadline', now] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const statsMap = new Map(stats.map((s) => [s._id.toString(), s]));

  return projects.map((project) => {
    const s = statsMap.get(project._id.toString()) || {
      totalTasks: 0,
      completedTasks: 0,
      overdueTasks: 0,
    };
    return {
      ...project,
      totalTasks: s.totalTasks,
      completedTasks: s.completedTasks,
      overdueTasks: s.overdueTasks,
    };
  });
}

export async function getProjectDetails(userId, projectId) {
  const validId = assertValidObjectId(projectId, 'project_id');
  const project = await Project.findOne({ _id: validId, userId }).lean();
  if (!project) {
    throw new ApiError(404, `Project not found with ID "${projectId}".`);
  }

  const tasks = await Task.find({ userId, projectId: validId })
    .populate('assigneeId', 'name email role')
    .sort({ createdAt: -1 })
    .lean();

  const now = new Date();
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'Completed' && t.deadline && new Date(t.deadline) < now
  ).length;

  return {
    project: {
      ...project,
      totalTasks,
      completedTasks,
      pendingTasks: totalTasks - completedTasks,
      overdueTasks,
    },
    tasks,
  };
}

export async function updateProject(userId, projectId, input, { source = 'web' } = {}) {
  const validId = assertValidObjectId(projectId, 'project_id');
  const project = await Project.findOne({ _id: validId, userId });
  if (!project) {
    throw new ApiError(404, `Project not found with ID "${projectId}".`);
  }

  const nextName = input.name ?? input.project_name;
  if (nextName !== undefined) {
    const trimmed = String(nextName).trim();
    if (trimmed.length < 2) {
      throw new ApiError(400, 'Project name must be at least 2 characters.');
    }
    project.name = trimmed;
  }

  if (input.description !== undefined) {
    project.description = String(input.description).trim();
  }

  const nextStartDate = input.startDate ?? input.start_date;
  if (nextStartDate !== undefined) {
    project.startDate = parseOptionalDate(nextStartDate, 'start date');
  }

  if (input.deadline !== undefined) {
    project.deadline = parseOptionalDate(input.deadline, 'deadline');
  }

  if (input.priority !== undefined) {
    if (!PROJECT_PRIORITIES.includes(input.priority)) {
      throw new ApiError(
        400,
        `Invalid priority "${input.priority}". Must be one of: ${PROJECT_PRIORITIES.join(', ')}.`
      );
    }
    project.priority = input.priority;
  }

  if (input.status !== undefined) {
    if (!PROJECT_STATUSES.includes(input.status)) {
      throw new ApiError(
        400,
        `Invalid status "${input.status}". Must be one of: ${PROJECT_STATUSES.join(', ')}.`
      );
    }
    project.status = input.status;
    if (input.status === 'Completed' && input.progress === undefined) {
      project.progress = 100;
    }
  }

  if (input.progress !== undefined) {
    const numericProgress = Number(input.progress);
    if (Number.isNaN(numericProgress) || numericProgress < 0 || numericProgress > 100) {
      throw new ApiError(400, 'Progress must be a number between 0 and 100.');
    }
    project.progress = Math.round(numericProgress);
  }

  await project.save();

  await logActivity({
    userId,
    action: 'PROJECT_UPDATED',
    description: `Updated project "${project.name}"`,
    source,
    relatedProjectId: project._id,
  });

  const details = await getProjectDetails(userId, project._id);
  return details.project;
}

export async function deleteProject(userId, projectId, { source = 'web' } = {}) {
  const validId = assertValidObjectId(projectId, 'project_id');
  const project = await Project.findOneAndDelete({ _id: validId, userId });
  if (!project) {
    throw new ApiError(404, `Project not found with ID "${projectId}".`);
  }

  const deletedTasksResult = await Task.deleteMany({ userId, projectId: validId });

  await logActivity({
    userId,
    action: 'PROJECT_DELETED',
    description: `Deleted project "${project.name}" and ${deletedTasksResult.deletedCount} associated task(s)`,
    source,
  });

  return {
    deletedProjectId: project._id.toString(),
    projectName: project.name,
    deletedTasksCount: deletedTasksResult.deletedCount,
  };
}

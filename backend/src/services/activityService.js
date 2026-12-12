import { Activity } from '../models/Activity.js';

export async function logActivity({
  userId,
  action,
  description,
  source = 'web',
  relatedProjectId = null,
  relatedTaskId = null,
}) {
  return Activity.create({
    userId,
    action,
    description,
    source,
    relatedProjectId,
    relatedTaskId,
  });
}

export async function listActivities(userId, { limit = 25, projectId } = {}) {
  const query = { userId };
  if (projectId) {
    query.relatedProjectId = projectId;
  }

  return Activity.find(query)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(limit) || 25, 100))
    .populate('relatedProjectId', 'name')
    .populate('relatedTaskId', 'title')
    .lean();
}

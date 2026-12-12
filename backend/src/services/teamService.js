import mongoose from 'mongoose';
import { TeamMember } from '../models/TeamMember.js';
import { Task } from '../models/Task.js';
import { ApiError } from '../utils/ApiError.js';
import { assertValidObjectId } from '../utils/helpers.js';
import { logActivity } from './activityService.js';

export async function resolveTeamMember(userId, assigneeInput) {
  if (assigneeInput === undefined) return undefined;
  if (assigneeInput === null || String(assigneeInput).trim() === '') return null;

  const raw = String(assigneeInput).trim();

  if (mongoose.Types.ObjectId.isValid(raw)) {
    const byId = await TeamMember.findOne({ _id: raw, userId });
    if (!byId) {
      throw new ApiError(404, `Team member not found with ID "${raw}".`);
    }
    return byId;
  }

  const members = await TeamMember.find({ userId }).lean();
  const lower = raw.toLowerCase();

  const exactEmail = members.find((m) => m.email.toLowerCase() === lower);
  if (exactEmail) return exactEmail;

  const exactName = members.filter((m) => m.name.toLowerCase() === lower);
  if (exactName.length === 1) return exactName[0];
  if (exactName.length > 1) {
    throw new ApiError(
      400,
      `Multiple team members match the name "${raw}". Please specify an email or team member ID.`
    );
  }

  const partialName = members.filter((m) => m.name.toLowerCase().includes(lower));
  if (partialName.length === 1) return partialName[0];
  if (partialName.length > 1) {
    throw new ApiError(
      400,
      `Multiple team members partially match "${raw}": ${partialName.map((m) => m.name).join(', ')}.`
    );
  }

  throw new ApiError(
    404,
    `Team member "${raw}" not found in your workspace. Please add them first or verify their name/ID.`
  );
}

export async function createTeamMember(userId, { name, email, role }, { source = 'web' } = {}) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await TeamMember.findOne({ userId, email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, `A team member with email "${normalizedEmail}" already exists.`);
  }

  const member = await TeamMember.create({
    userId,
    name: String(name).trim(),
    email: normalizedEmail,
    role: role ? String(role).trim() : 'Member',
  });

  await logActivity({
    userId,
    action: 'TEAM_MEMBER_ADDED',
    description: `Added team member "${member.name}" (${member.role})`,
    source,
  });

  return {
    ...member.toObject(),
    assignedTasks: 0,
    completedTasks: 0,
    inProgressTasks: 0,
    overdueTasks: 0,
  };
}

export async function listTeamMembers(userId) {
  const members = await TeamMember.find({ userId }).sort({ createdAt: -1 }).lean();
  if (members.length === 0) return [];

  const now = new Date();
  const stats = await Task.aggregate([
    { $match: { userId: members[0].userId, assigneeId: { $ne: null } } },
    {
      $group: {
        _id: '$assigneeId',
        assignedTasks: { $sum: 1 },
        completedTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
        },
        inProgressTasks: {
          $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] },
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

  return members.map((member) => {
    const s = statsMap.get(member._id.toString()) || {
      assignedTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
      overdueTasks: 0,
    };
    return {
      ...member,
      assignedTasks: s.assignedTasks,
      completedTasks: s.completedTasks,
      inProgressTasks: s.inProgressTasks,
      overdueTasks: s.overdueTasks,
    };
  });
}

export async function getTeamMemberDetails(userId, memberId) {
  const validId = assertValidObjectId(memberId, 'member_id');
  const member = await TeamMember.findOne({ _id: validId, userId }).lean();
  if (!member) {
    throw new ApiError(404, `Team member not found with ID "${memberId}".`);
  }

  const tasks = await Task.find({ userId, assigneeId: validId })
    .populate('projectId', 'name status priority')
    .sort({ deadline: 1, createdAt: -1 })
    .lean();

  const now = new Date();
  const assignedTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'Completed' && t.deadline && new Date(t.deadline) < now
  ).length;

  return {
    member: {
      ...member,
      assignedTasks,
      completedTasks,
      overdueTasks,
    },
    tasks,
  };
}

export async function updateTeamMember(userId, memberId, { name, email, role }) {
  const validId = assertValidObjectId(memberId, 'member_id');
  const member = await TeamMember.findOne({ _id: validId, userId });
  if (!member) {
    throw new ApiError(404, `Team member not found with ID "${memberId}".`);
  }

  if (email !== undefined) {
    const normalizedEmail = String(email).trim().toLowerCase();
    const conflict = await TeamMember.findOne({
      userId,
      email: normalizedEmail,
      _id: { $ne: validId },
    });
    if (conflict) {
      throw new ApiError(409, `Another team member already uses "${normalizedEmail}".`);
    }
    member.email = normalizedEmail;
  }

  if (name !== undefined) member.name = String(name).trim();
  if (role !== undefined) member.role = String(role).trim();

  await member.save();
  const details = await getTeamMemberDetails(userId, member._id);
  return details.member;
}

export async function deleteTeamMember(userId, memberId) {
  const validId = assertValidObjectId(memberId, 'member_id');
  const member = await TeamMember.findOneAndDelete({ _id: validId, userId });
  if (!member) {
    throw new ApiError(404, `Team member not found with ID "${memberId}".`);
  }

  await Task.updateMany({ userId, assigneeId: validId }, { $set: { assigneeId: null } });

  return {
    deletedMemberId: member._id.toString(),
    name: member.name,
  };
}

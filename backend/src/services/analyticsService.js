import { Project, PROJECT_STATUSES } from '../models/Project.js';
import { Task, TASK_PRIORITIES, TASK_STATUSES } from '../models/Task.js';
import { Activity } from '../models/Activity.js';
import { listTeamMembers } from './teamService.js';

export async function getDashboardSummary(userId) {
  const now = new Date();
  const inFourteenDays = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const [projects, tasks, recentActivities] = await Promise.all([
    Project.find({ userId }).sort({ updatedAt: -1 }).lean(),
    Task.find({ userId })
      .populate('projectId', 'name')
      .populate('assigneeId', 'name email')
      .lean(),
    Activity.find({ userId })
      .sort({ createdAt: -1 })
      .limit(12)
      .populate('relatedProjectId', 'name')
      .populate('relatedTaskId', 'title')
      .lean(),
  ]);

  const totalProjects = projects.length;
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const pendingTasks = totalTasks - completedTasks;
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'Completed' && t.deadline && new Date(t.deadline) < now
  ).length;

  let overallCompletionPercentage = 0;
  if (totalTasks > 0) {
    overallCompletionPercentage = Math.round((completedTasks / totalTasks) * 100);
  } else if (totalProjects > 0) {
    const sumProgress = projects.reduce((acc, p) => acc + (p.progress || 0), 0);
    overallCompletionPercentage = Math.round(sumProgress / totalProjects);
  }

  const tasksByStatus = TASK_STATUSES.map((status) => ({
    status,
    count: tasks.filter((t) => t.status === status).length,
  }));

  const tasksByPriority = TASK_PRIORITIES.map((priority) => ({
    priority,
    count: tasks.filter((t) => t.priority === priority).length,
  }));

  const projectProgress = projects.slice(0, 8).map((project) => {
    const projectTasks = tasks.filter(
      (t) => t.projectId && t.projectId._id.toString() === project._id.toString()
    );
    const done = projectTasks.filter((t) => t.status === 'Completed').length;
    return {
      _id: project._id,
      name: project.name,
      status: project.status,
      priority: project.priority,
      progress: project.progress ?? 0,
      deadline: project.deadline,
      totalTasks: projectTasks.length,
      completedTasks: done,
    };
  });

  const upcomingTaskDeadlines = tasks
    .filter(
      (t) =>
        t.status !== 'Completed' &&
        t.deadline &&
        new Date(t.deadline) >= now &&
        new Date(t.deadline) <= inFourteenDays
    )
    .map((t) => ({
      id: t._id,
      type: 'task',
      title: t.title,
      projectName: t.projectId?.name || 'Project',
      projectId: t.projectId?._id || null,
      assigneeName: t.assigneeId?.name || 'Unassigned',
      priority: t.priority,
      status: t.status,
      deadline: t.deadline,
    }));

  const upcomingProjectDeadlines = projects
    .filter(
      (p) =>
        p.status !== 'Completed' &&
        p.deadline &&
        new Date(p.deadline) >= now &&
        new Date(p.deadline) <= inFourteenDays
    )
    .map((p) => ({
      id: p._id,
      type: 'project',
      title: p.name,
      projectName: p.name,
      projectId: p._id,
      priority: p.priority,
      status: p.status,
      deadline: p.deadline,
    }));

  const upcomingDeadlines = [...upcomingTaskDeadlines, ...upcomingProjectDeadlines]
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline))
    .slice(0, 10);

  return {
    metrics: {
      totalProjects,
      totalTasks,
      completedTasks,
      pendingTasks,
      overdueTasks,
      overallCompletionPercentage,
    },
    tasksByStatus,
    tasksByPriority,
    projectProgress,
    upcomingDeadlines,
    recentActivities,
  };
}

export async function getAnalyticsReport(userId) {
  const now = new Date();
  const [projects, tasks, teamMembers] = await Promise.all([
    Project.find({ userId }).sort({ createdAt: -1 }).lean(),
    Task.find({ userId })
      .populate('projectId', 'name status')
      .populate('assigneeId', 'name email role')
      .lean(),
    listTeamMembers(userId),
  ]);

  const totalProjects = projects.length;
  const completedProjects = projects.filter((p) => p.status === 'Completed').length;
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
  const overdueList = tasks
    .filter((t) => t.status !== 'Completed' && t.deadline && new Date(t.deadline) < now)
    .sort((a, b) => new Date(a.deadline) - new Date(b.deadline));

  const projectStatusBreakdown = PROJECT_STATUSES.map((status) => ({
    status,
    count: projects.filter((p) => p.status === status).length,
  }));

  const taskStatusBreakdown = TASK_STATUSES.map((status) => ({
    status,
    count: tasks.filter((t) => t.status === status).length,
  }));

  const taskPriorityBreakdown = TASK_PRIORITIES.map((priority) => ({
    priority,
    count: tasks.filter((t) => t.priority === priority).length,
  }));

  const projectCompletionStats = projects.map((p) => {
    const pTasks = tasks.filter(
      (t) => t.projectId && t.projectId._id.toString() === p._id.toString()
    );
    const done = pTasks.filter((t) => t.status === 'Completed').length;
    const overdue = pTasks.filter(
      (t) => t.status !== 'Completed' && t.deadline && new Date(t.deadline) < now
    ).length;

    return {
      _id: p._id,
      name: p.name,
      status: p.status,
      priority: p.priority,
      progress: p.progress ?? 0,
      totalTasks: pTasks.length,
      completedTasks: done,
      overdueTasks: overdue,
      deadline: p.deadline,
    };
  });

  const teamPerformance = teamMembers.map((m) => {
    const mTasks = tasks.filter(
      (t) => t.assigneeId && t.assigneeId._id.toString() === m._id.toString()
    );
    const done = mTasks.filter((t) => t.status === 'Completed').length;
    const inProgress = mTasks.filter((t) => t.status === 'In Progress').length;
    const review = mTasks.filter((t) => t.status === 'Review').length;
    const todo = mTasks.filter((t) => t.status === 'To Do').length;
    const overdue = mTasks.filter(
      (t) => t.status !== 'Completed' && t.deadline && new Date(t.deadline) < now
    ).length;

    return {
      _id: m._id,
      name: m.name,
      email: m.email,
      role: m.role,
      assignedTasks: mTasks.length,
      completedTasks: done,
      inProgressTasks: inProgress,
      reviewTasks: review,
      todoTasks: todo,
      overdueTasks: overdue,
      completionRate: mTasks.length > 0 ? Math.round((done / mTasks.length) * 100) : 0,
    };
  });

  const overdueByPriority = TASK_PRIORITIES.map((priority) => ({
    priority,
    count: overdueList.filter((t) => t.priority === priority).length,
  }));

  return {
    overview: {
      totalProjects,
      completedProjects,
      projectCompletionRate:
        totalProjects > 0 ? Math.round((completedProjects / totalProjects) * 100) : 0,
      totalTasks,
      completedTasks,
      taskCompletionRate:
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      overdueCount: overdueList.length,
    },
    projectStatusBreakdown,
    taskStatusBreakdown,
    taskPriorityBreakdown,
    projectCompletionStats,
    overdueReport: {
      totalOverdue: overdueList.length,
      byPriority: overdueByPriority,
      tasks: overdueList,
    },
    teamPerformance,
  };
}

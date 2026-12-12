import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { analyticsApi } from '../services/analyticsApi.js';
import { getApiErrorMessage } from '../services/api.js';
import { Card, LoadingSpinner, ProgressBar } from '../components/common/Card.jsx';
import { PriorityBadge, StatusBadge } from '../components/common/Badge.jsx';
import { formatDate } from '../utils/formatters.js';

export function AnalyticsPage() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    analyticsApi
      .getReport()
      .then(setReport)
      .catch((err) => setError(getApiErrorMessage(err, 'Failed to load analytics.')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSpinner label="Crunching workspace analytics..." />;

  if (error) {
    return (
      <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  const {
    overview,
    projectCompletionStats,
    taskStatusBreakdown,
    taskPriorityBreakdown,
    overdueReport,
    teamPerformance,
  } = report;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Analytics</h1>
        <p className="text-sm text-slate-500 mt-1">
          Detailed project completion, task throughput, overdue reports, and team performance.
        </p>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500">Project Completion Rate</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {overview.projectCompletionRate}%
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {overview.completedProjects} of {overview.totalProjects} projects completed
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500">Task Completion Rate</p>
          <p className="text-2xl font-bold text-indigo-600 mt-1 tabular-nums">
            {overview.taskCompletionRate}%
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {overview.completedTasks} of {overview.totalTasks} tasks completed
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500">Overdue Tasks</p>
          <p className="text-2xl font-bold text-rose-600 mt-1 tabular-nums">
            {overview.overdueCount}
          </p>
          <p className="text-xs text-slate-400 mt-1">Incomplete tasks past deadline</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium text-slate-500">Active Team Members</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
            {teamPerformance.length}
          </p>
          <p className="text-xs text-slate-400 mt-1">Tracked contributors</p>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">
            Task Status & Priority Breakdown
          </h2>
          <p className="text-xs text-slate-500 mb-4">Volume across statuses and priorities</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={taskStatusBreakdown} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="count" name="Tasks" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>

            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={taskPriorityBreakdown} margin={{ top: 8, right: 8, left: -16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="priority" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="count" name="Tasks" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Team Member Performance</h2>
          <p className="text-xs text-slate-500 mb-4">Assigned vs. completed tasks per member</p>
          {teamPerformance.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              Add team members and assign tasks to see performance charts.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={teamPerformance} margin={{ top: 8, right: 12, left: -16, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="assignedTasks" name="Assigned" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="completedTasks" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="overdueTasks" name="Overdue" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Project Completion Table */}
      <Card className="p-5">
        <h2 className="text-base font-semibold text-slate-900 mb-4">Project Completion Statistics</h2>
        {projectCompletionStats.length === 0 ? (
          <p className="text-sm text-slate-400 py-6 text-center">No projects available.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500 uppercase">
                  <th className="py-2.5 pr-4">Project</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Tasks</th>
                  <th className="py-2.5 px-4">Overdue</th>
                  <th className="py-2.5 px-4 w-48">Progress</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projectCompletionStats.map((p) => (
                  <tr key={p._id}>
                    <td className="py-3 pr-4 font-medium text-slate-900">
                      <Link to={`/projects/${p._id}`} className="hover:text-indigo-600">
                        {p.name}
                      </Link>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="py-3 px-4 text-slate-600 tabular-nums">
                      {p.completedTasks}/{p.totalTasks}
                    </td>
                    <td className="py-3 px-4">
                      <span className={p.overdueTasks > 0 ? 'text-rose-600 font-semibold' : 'text-slate-500'}>
                        {p.overdueTasks}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <ProgressBar value={p.progress} size="sm" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Overdue Report */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Overdue Task Report</h2>
            <p className="text-xs text-slate-500">
              Tasks past their deadline that are not yet marked Completed
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            {overdueReport.totalOverdue} Overdue
          </span>
        </div>
        {overdueReport.tasks.length === 0 ? (
          <p className="text-sm text-emerald-600 py-6 text-center font-medium">
            Great news — there are zero overdue tasks right now.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500 uppercase">
                  <th className="py-2.5 pr-4">Task</th>
                  <th className="py-2.5 px-4">Project</th>
                  <th className="py-2.5 px-4">Assignee</th>
                  <th className="py-2.5 px-4">Priority</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 pl-4">Deadline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {overdueReport.tasks.map((t) => (
                  <tr key={t._id}>
                    <td className="py-3 pr-4 font-medium text-slate-900">{t.title}</td>
                    <td className="py-3 px-4 text-slate-600">{t.projectId?.name || '—'}</td>
                    <td className="py-3 px-4 text-slate-600">{t.assigneeId?.name || 'Unassigned'}</td>
                    <td className="py-3 px-4">
                      <PriorityBadge priority={t.priority} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={t.status} />
                    </td>
                    <td className="py-3 pl-4 text-rose-600 font-semibold text-xs">
                      {formatDate(t.deadline)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

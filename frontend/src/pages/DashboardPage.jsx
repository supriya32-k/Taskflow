import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  CheckSquare,
  CheckCircle2,
  Clock,
  AlertTriangle,
  TrendingUp,
  CalendarClock,
  Activity as ActivityIcon,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import { analyticsApi } from '../services/analyticsApi.js';
import { getApiErrorMessage } from '../services/api.js';
import { Card, LoadingSpinner, ProgressBar } from '../components/common/Card.jsx';
import { PriorityBadge, SourceBadge, StatusBadge } from '../components/common/Badge.jsx';
import { formatDate, formatRelativeTime } from '../utils/formatters.js';

const STATUS_COLORS = {
  'To Do': '#94a3b8',
  'In Progress': '#4f46e5',
  Review: '#f59e0b',
  Completed: '#10b981',
};

export function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setError('');
    try {
      const summary = await analyticsApi.getDashboard();
      setData(summary);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dashboard.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <LoadingSpinner label="Loading workspace overview..." />;

  if (error) {
    return (
      <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
        {error}
      </div>
    );
  }

  const {
    metrics,
    tasksByStatus,
    projectProgress,
    upcomingDeadlines,
    recentActivities,
  } = data;

  const kpis = [
    {
      label: 'Total Projects',
      value: metrics.totalProjects,
      icon: FolderKanban,
      tone: 'bg-indigo-50 text-indigo-600',
    },
    {
      label: 'Total Tasks',
      value: metrics.totalTasks,
      icon: CheckSquare,
      tone: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Completed Tasks',
      value: metrics.completedTasks,
      icon: CheckCircle2,
      tone: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Pending Tasks',
      value: metrics.pendingTasks,
      icon: Clock,
      tone: 'bg-amber-50 text-amber-600',
    },
    {
      label: 'Overdue Tasks',
      value: metrics.overdueTasks,
      icon: AlertTriangle,
      tone: 'bg-rose-50 text-rose-600',
    },
    {
      label: 'Overall Completion',
      value: `${metrics.overallCompletionPercentage}%`,
      icon: TrendingUp,
      tone: 'bg-violet-50 text-violet-600',
    },
  ];

  const nonZeroStatus = tasksByStatus.filter((s) => s.count > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time overview across projects, tasks, deadlines, and Claude MCP activity.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 shadow-2xs"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <Link
            to="/projects"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-2xs"
          >
            Manage Projects
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{item.label}</span>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${item.tone}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-900 mt-2 tabular-nums">{item.value}</p>
            </Card>
          );
        })}
      </div>

      {/* Overall Completion Bar */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Overall Workspace Completion</h2>
            <p className="text-xs text-slate-500">
              {metrics.completedTasks} of {metrics.totalTasks} tasks completed across{' '}
              {metrics.totalProjects} project(s)
            </p>
          </div>
          <span className="text-lg font-bold text-indigo-600 tabular-nums">
            {metrics.overallCompletionPercentage}%
          </span>
        </div>
        <ProgressBar value={metrics.overallCompletionPercentage} showLabel={false} />
      </Card>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Project Progress</h2>
              <p className="text-xs text-slate-500">Completion percentage by project</p>
            </div>
            <Link to="/projects" className="text-xs font-medium text-indigo-600 hover:underline">
              View all
            </Link>
          </div>
          {projectProgress.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              Create your first project to track progress.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={projectProgress} margin={{ top: 8, right: 12, left: -12, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={{ stroke: '#e2e8f0' }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fontSize: 12, fill: '#64748b' }}
                    tickLine={false}
                    axisLine={false}
                    unit="%"
                  />
                  <Tooltip
                    formatter={(val) => [`${val}%`, 'Progress']}
                    contentStyle={{
                      borderRadius: '12px',
                      borderColor: '#e2e8f0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="progress" fill="#4f46e5" radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Tasks by Status</h2>
              <p className="text-xs text-slate-500">Distribution across workflow stages</p>
            </div>
            <Link to="/tasks" className="text-xs font-medium text-indigo-600 hover:underline">
              View tasks
            </Link>
          </div>
          {nonZeroStatus.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-400">
              No tasks yet. Add tasks via the web app or Claude MCP.
            </div>
          ) : (
            <div className="h-64 flex flex-col sm:flex-row items-center">
              <div className="w-full sm:w-1/2 h-48 sm:h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={nonZeroStatus}
                      dataKey="count"
                      nameKey="status"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {nonZeroStatus.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLORS[entry.status] || '#64748b'}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: '12px',
                        borderColor: '#e2e8f0',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full sm:w-1/2 space-y-2.5 pl-0 sm:pl-4">
                {tasksByStatus.map((item) => (
                  <div key={item.status} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: STATUS_COLORS[item.status] }}
                      />
                      <span className="text-slate-600">{item.status}</span>
                    </div>
                    <span className="font-semibold text-slate-900 tabular-nums">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* Upcoming Deadlines & Recent Activities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">Upcoming Deadlines</h2>
            </div>
            <Link to="/calendar" className="text-xs font-medium text-indigo-600 hover:underline">
              Open calendar
            </Link>
          </div>
          {upcomingDeadlines.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              No deadlines scheduled within the next 14 days.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {upcomingDeadlines.map((item) => (
                <div key={`${item.type}-${item.id}`} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      to={item.projectId ? `/projects/${item.projectId}` : '/projects'}
                      className="text-sm font-medium text-slate-900 hover:text-indigo-600 truncate block"
                    >
                      {item.title}
                    </Link>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.type === 'project' ? 'Project deadline' : `Task in ${item.projectName}`}
                      {item.assigneeName ? ` • ${item.assigneeName}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <PriorityBadge priority={item.priority} />
                    <span className="text-xs font-medium text-slate-600 tabular-nums">
                      {formatDate(item.deadline)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <ActivityIcon className="w-4 h-4 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">Recent Activity</h2>
            </div>
            <span className="text-xs text-slate-400">Web & Claude MCP</span>
          </div>
          {recentActivities.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              Activity will appear here as you create or update projects and tasks.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivities.map((act) => (
                <div key={act._id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-800">{act.description}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <SourceBadge source={act.source} />
                      <span className="text-xs text-slate-400">
                        {formatRelativeTime(act.createdAt)}
                      </span>
                    </div>
                  </div>
                  {act.relatedProjectId?._id && (
                    <Link
                      to={`/projects/${act.relatedProjectId._id}`}
                      className="text-xs font-medium text-indigo-600 hover:underline shrink-0"
                    >
                      {act.relatedProjectId.name}
                    </Link>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

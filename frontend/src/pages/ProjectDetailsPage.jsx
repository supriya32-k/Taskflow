import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Calendar,
  Pencil,
  Plus,
  Trash2,
  CheckSquare,
} from 'lucide-react';
import { projectApi } from '../services/projectApi.js';
import { taskApi } from '../services/taskApi.js';
import { teamApi } from '../services/teamApi.js';
import { getApiErrorMessage } from '../services/api.js';
import { Card, EmptyState, LoadingSpinner, ProgressBar } from '../components/common/Card.jsx';
import { PriorityBadge, StatusBadge } from '../components/common/Badge.jsx';
import { ProjectFormModal } from '../components/projects/ProjectFormModal.jsx';
import { TaskFormModal } from '../components/tasks/TaskFormModal.jsx';
import { formatDate, isOverdue } from '../utils/formatters.js';

export function ProjectDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [details, setDetails] = useState(null);
  const [allProjects, setAllProjects] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const loadData = async () => {
    setError('');
    try {
      const [projectData, projectsList, membersList] = await Promise.all([
        projectApi.getById(id),
        projectApi.list(),
        teamApi.list(),
      ]);
      setDetails(projectData);
      setAllProjects(projectsList);
      setTeamMembers(membersList);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load project details.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleUpdateProject = async (payload) => {
    await projectApi.update(id, payload);
    await loadData();
  };

  const handleDeleteProject = async () => {
    if (!window.confirm('Delete this project and all its tasks?')) return;
    await projectApi.remove(id);
    navigate('/projects');
  };

  const handleSaveTask = async (payload) => {
    if (editingTask) {
      await taskApi.update(editingTask._id, payload);
    } else {
      await taskApi.create(payload);
    }
    await loadData();
  };

  const handleStatusChange = async (taskId, nextStatus) => {
    await taskApi.updateStatus(taskId, nextStatus);
    await loadData();
  };

  const handleDeleteTask = async (taskId) => {
    if (!window.confirm('Delete this task?')) return;
    await taskApi.remove(taskId);
    await loadData();
  };

  if (loading) return <LoadingSpinner label="Loading project details..." />;

  if (error || !details) {
    return (
      <div className="space-y-4">
        <Link to="/projects" className="inline-flex items-center gap-2 text-sm text-indigo-600 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to projects
        </Link>
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error || 'Project not found.'}
        </div>
      </div>
    );
  }

  const { project, tasks } = details;

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-indigo-600 mb-3"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Projects
        </Link>

        <Card className="p-6">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold text-slate-900">{project.name}</h1>
                <StatusBadge status={project.status} />
                <PriorityBadge priority={project.priority} />
              </div>
              <p className="text-sm text-slate-600 max-w-3xl">
                {project.description || 'No description provided.'}
              </p>
              <div className="flex flex-wrap items-center gap-5 text-xs text-slate-500 pt-1">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  Start: {formatDate(project.startDate)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  Deadline: {formatDate(project.deadline)}
                </span>
                <span>
                  {project.completedTasks}/{project.totalTasks} tasks completed
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setProjectModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <Pencil className="w-4 h-4" />
                Edit
              </button>
              <button
                type="button"
                onClick={handleDeleteProject}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 text-sm font-medium text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600 mb-1.5">
              <span>Project Completion</span>
              <span>{project.progress}%</span>
            </div>
            <ProgressBar value={project.progress} showLabel={false} />
          </div>
        </Card>
      </div>

      {/* Tasks List */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Project Tasks ({tasks.length})</h2>
        <button
          type="button"
          onClick={() => {
            setEditingTask(null);
            setTaskModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
        >
          <Plus className="w-4 h-4" />
          Add Task
        </button>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No tasks in this project yet"
          description="Add tasks directly or ask Claude to add tasks to this project."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Create First Task
            </button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Task</th>
                  <th className="py-3 px-4">Assignee</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Deadline</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {tasks.map((task) => {
                  const overdue = isOverdue(task.deadline, task.status);
                  return (
                    <tr key={task._id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900">{task.title}</p>
                        {task.description && (
                          <p className="text-xs text-slate-500 truncate max-w-xs">
                            {task.description}
                          </p>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {task.assigneeId?.name || (
                          <span className="text-slate-400 italic">Unassigned</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <PriorityBadge priority={task.priority} />
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={task.status}
                          onChange={(e) => handleStatusChange(task._id, e.target.value)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        >
                          <option value="To Do">To Do</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Review">Review</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <span className={overdue ? 'text-rose-600 font-semibold' : 'text-slate-600'}>
                          {formatDate(task.deadline)}
                          {overdue && ' (Overdue)'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTask(task);
                              setTaskModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                            title="Edit task"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(task._id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Delete task"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <ProjectFormModal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        onSubmit={handleUpdateProject}
        initialData={project}
      />

      <TaskFormModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        onSubmit={handleSaveTask}
        initialData={editingTask}
        projects={allProjects}
        teamMembers={teamMembers}
        defaultProjectId={id}
      />
    </div>
  );
}

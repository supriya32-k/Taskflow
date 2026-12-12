import { useEffect, useState } from 'react';
import { Plus, Users, Mail, Pencil, Trash2, Eye } from 'lucide-react';
import { teamApi } from '../services/teamApi.js';
import { getApiErrorMessage } from '../services/api.js';
import { Card, EmptyState, LoadingSpinner, ProgressBar } from '../components/common/Card.jsx';
import { Modal } from '../components/common/Modal.jsx';
import { PriorityBadge, StatusBadge } from '../components/common/Badge.jsx';
import { TeamMemberModal } from '../components/team/TeamMemberModal.jsx';
import { formatDate } from '../utils/formatters.js';

export function TeamMembersPage() {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState(null);
  const [selectedDetails, setSelectedDetails] = useState(null);

  const loadMembers = async () => {
    setError('');
    try {
      const list = await teamApi.list();
      setMembers(list);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load team members.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
  }, []);

  const handleSave = async (payload) => {
    if (editingMember) {
      await teamApi.update(editingMember._id, payload);
    } else {
      await teamApi.create(payload);
    }
    await loadMembers();
  };

  const handleDelete = async (member) => {
    if (!window.confirm(`Remove "${member.name}" from your team? Their tasks will become unassigned.`)) {
      return;
    }
    try {
      await teamApi.remove(member._id);
      await loadMembers();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to remove team member.'));
    }
  };

  const openDetails = async (memberId) => {
    try {
      const data = await teamApi.getById(memberId);
      setSelectedDetails(data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load member details.'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Team Members</h1>
          <p className="text-sm text-slate-500 mt-1">
            Add collaborators and track assigned vs. completed tasks per member.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingMember(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-xs"
        >
          <Plus className="w-4 h-4" />
          Add Team Member
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading team roster..." />
      ) : members.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No team members added yet"
          description="Add team members so you or Claude can assign tasks to them."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingMember(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Add First Member
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {members.map((member) => {
            const rate =
              member.assignedTasks > 0
                ? Math.round((member.completedTasks / member.assignedTasks) * 100)
                : 0;
            return (
              <Card key={member._id} className="p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-700 font-semibold flex items-center justify-center shrink-0">
                      {member.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 truncate">
                        {member.name}
                      </h3>
                      <p className="text-xs font-medium text-indigo-600">{member.role}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openDetails(member._id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                      title="View assigned tasks"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMember(member);
                        setModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                      title="Edit member"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(member)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Remove member"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span className="truncate">{member.email}</span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-xl p-3">
                  <div>
                    <p className="text-lg font-bold text-slate-900 tabular-nums">
                      {member.assignedTasks}
                    </p>
                    <p className="text-[11px] text-slate-500">Assigned</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-emerald-600 tabular-nums">
                      {member.completedTasks}
                    </p>
                    <p className="text-[11px] text-slate-500">Completed</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-rose-600 tabular-nums">
                      {member.overdueTasks}
                    </p>
                    <p className="text-[11px] text-slate-500">Overdue</p>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                    <span>Completion Rate</span>
                  </div>
                  <ProgressBar value={rate} size="sm" />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <TeamMemberModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSave}
        initialData={editingMember}
      />

      <Modal
        isOpen={Boolean(selectedDetails)}
        onClose={() => setSelectedDetails(null)}
        title={selectedDetails ? `${selectedDetails.member.name} – Assigned Tasks` : ''}
        maxWidth="max-w-2xl"
      >
        {selectedDetails && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 text-sm">
              <div>
                <p className="font-medium text-slate-900">{selectedDetails.member.role}</p>
                <p className="text-xs text-slate-500">{selectedDetails.member.email}</p>
              </div>
              <div className="text-xs text-slate-600">
                {selectedDetails.member.completedTasks}/{selectedDetails.member.assignedTasks} tasks completed
              </div>
            </div>

            {selectedDetails.tasks.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No tasks assigned to {selectedDetails.member.name} yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {selectedDetails.tasks.map((task) => (
                  <div key={task._id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{task.title}</p>
                      <p className="text-xs text-slate-500">
                        {task.projectId?.name || 'Project'} • Due {formatDate(task.deadline)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <PriorityBadge priority={task.priority} />
                      <StatusBadge status={task.status} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { projectApi } from '../services/projectApi.js';
import { taskApi } from '../services/taskApi.js';
import { getApiErrorMessage } from '../services/api.js';
import { Card, LoadingSpinner } from '../components/common/Card.jsx';
import { isOverdue } from '../utils/formatters.js';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function dateKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function CalendarPage() {
  const [view, setView] = useState('month'); // 'month' | 'week'
  const [cursor, setCursor] = useState(() => new Date());
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([projectApi.list(), taskApi.list()])
      .then(([pList, tList]) => {
        setProjects(pList);
        setTasks(tList);
      })
      .catch((err) => setError(getApiErrorMessage(err, 'Failed to load calendar deadlines.')))
      .finally(() => setLoading(false));
  }, []);

  const eventsByDate = useMemo(() => {
    const map = new Map();
    const pushEvent = (date, ev) => {
      if (!date) return;
      const key = dateKey(date);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(ev);
    };

    projects.forEach((p) => {
      if (p.deadline) {
        pushEvent(p.deadline, {
          id: p._id,
          kind: 'project',
          title: p.name,
          status: p.status,
          overdue: isOverdue(p.deadline, p.status),
          link: `/projects/${p._id}`,
        });
      }
    });

    tasks.forEach((t) => {
      if (t.deadline) {
        pushEvent(t.deadline, {
          id: t._id,
          kind: 'task',
          title: t.title,
          projectName: t.projectId?.name,
          status: t.status,
          overdue: isOverdue(t.deadline, t.status),
          link: t.projectId?._id ? `/projects/${t.projectId._id}` : '/tasks',
        });
      }
    });

    return map;
  }, [projects, tasks]);

  const calendarDays = useMemo(() => {
    if (view === 'week') {
      const start = new Date(cursor);
      start.setDate(cursor.getDate() - cursor.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return { date: d, inCurrentMonth: true };
      });
    }

    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      cells.push({ date: new Date(year, month, -i), inCurrentMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ date: new Date(year, month, d), inCurrentMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const nextIdx = cells.length - (startOffset + daysInMonth) + 1;
      cells.push({ date: new Date(year, month + 1, nextIdx), inCurrentMonth: false });
    }
    return cells;
  }, [cursor, view]);

  const shiftPeriod = (delta) => {
    const next = new Date(cursor);
    if (view === 'week') {
      next.setDate(cursor.getDate() + delta * 7);
    } else {
      next.setMonth(cursor.getMonth() + delta);
    }
    setCursor(next);
  };

  const todayKey = dateKey(new Date());
  const headerLabel =
    view === 'month'
      ? cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
      : `Week of ${calendarDays[0].date.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
        })} – ${calendarDays[6].date.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        })}`;

  if (loading) return <LoadingSpinner label="Loading deadline calendar..." />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Calendar</h1>
          <p className="text-sm text-slate-500 mt-1">
            Visualize upcoming project milestones and task deadlines in monthly or weekly view.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setView('month')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                view === 'month' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setView('week')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                view === 'week' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Weekly
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-700">
          {error}
        </div>
      )}

      <Card className="p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-semibold text-slate-900">{headerLabel}</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCursor(new Date())}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 mb-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-600" /> Project Deadline
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-sky-500" /> Task Deadline
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Completed
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Overdue
          </span>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 border-t border-l border-slate-200 rounded-t-xl overflow-hidden bg-slate-50">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2 px-2 text-center text-xs font-semibold text-slate-500 border-r border-b border-slate-200"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Grid */}
        <div className="grid grid-cols-7 border-l border-slate-200 rounded-b-xl overflow-hidden">
          {calendarDays.map((cell) => {
            const key = dateKey(cell.date);
            const items = eventsByDate.get(key) || [];
            const isToday = key === todayKey;

            return (
              <div
                key={key}
                className={`${
                  view === 'week' ? 'min-h-[220px]' : 'min-h-[110px]'
                } p-2 border-r border-b border-slate-200 ${
                  cell.inCurrentMonth ? 'bg-white' : 'bg-slate-50/60 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className={`inline-flex items-center justify-center w-6 h-6 text-xs font-semibold rounded-full ${
                      isToday
                        ? 'bg-indigo-600 text-white'
                        : cell.inCurrentMonth
                        ? 'text-slate-700'
                        : 'text-slate-400'
                    }`}
                  >
                    {cell.date.getDate()}
                  </span>
                  {items.length > 0 && (
                    <span className="text-[10px] font-medium text-slate-400">{items.length}</span>
                  )}
                </div>

                <div className="space-y-1">
                  {items.map((ev) => {
                    const pillColor =
                      ev.status === 'Completed'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : ev.overdue
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : ev.kind === 'project'
                        ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        : 'bg-sky-50 text-sky-700 border-sky-200';

                    return (
                      <Link
                        key={`${ev.kind}-${ev.id}`}
                        to={ev.link}
                        className={`block px-1.5 py-1 rounded-md border text-[11px] font-medium truncate hover:opacity-85 ${pillColor}`}
                        title={`${ev.kind === 'project' ? 'Project' : 'Task'}: ${ev.title}`}
                      >
                        {ev.kind === 'project' ? '★ ' : ''}
                        {ev.title}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

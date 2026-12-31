import { useState, useEffect, useRef } from "react";
import { Plus, Trash2, Clock, Pencil } from "lucide-react";
import { api } from "../utils/api";
import { useAppStore } from "../store/useAppStore";
import { Project } from "../types";
import {
  formatDate,
  formatHoursMinutes,
  billableSecs,
  toDateInputValue,
} from "../utils/dateUtils";
import AddSessionModal from "../components/AddSessionModal";
import ConfirmModal from "../components/ConfirmModal";
import { btn, pageClass } from "../components/styles";
import {
  ActionMenu,
  Field,
  PageHeader,
  Pagination,
  Select,
} from "../components/ui";

interface SessionRow {
  id: number;
  project_id: number;
  project_name: string;
  start_time: string;
  end_time: string | null;
  duration_seconds: number;
  notes: string;
  is_manual: boolean;
  color: string;
  hourly_rate: number;
  currency: string;
}

// Every project, archived ones included, and the sessions in the period.
async function loadSessions(startDate: string, endDate: string) {
  const projects = (await api.projects.getAllIncludingArchived()) as Project[];
  const start = new Date(`${startDate}T00:00:00`).toISOString();
  const end = new Date(`${endDate}T23:59:59`).toISOString();
  const sessions = (await api.sessions.getByDateRange(
    start,
    end,
  )) as SessionRow[];
  return { projects, sessions };
}

export default function Timesheet() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { projects, setProjects } = useAppStore();
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingSession, setEditingSession] = useState<SessionRow | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const [selectedProject, setSelectedProject] = useState<number | "all">("all");
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return toDateInputValue(d);
  });
  const [endDate, setEndDate] = useState(() => {
    return toDateInputValue(new Date());
  });
  const [pageSize, setPageSize] = useState(25);
  // The page belongs to the filters it was chosen with: when they change, it
  // goes back to 1 in the same render, without an effect.
  const filters = `${selectedProject} ${startDate} ${endDate} ${pageSize}`;
  const [page, setPage] = useState({ filters, number: 1 });
  if (page.filters !== filters) setPage({ filters, number: 1 });
  const currentPage = page.filters === filters ? page.number : 1;
  const setCurrentPage = (number: number) => setPage({ filters, number });

  // The sessions on screen belong to the period they were loaded for; until
  // those of the current period arrive, the page shows that it is loading.
  // A reload after an add, edit or delete counts as a new request.
  const [reloads, setReloads] = useState(0);
  const reload = () => setReloads((n) => n + 1);
  const request = `${startDate} ${endDate} ${reloads}`;
  const [loaded, setLoaded] = useState("");
  const loading = loaded !== request;

  useEffect(() => {
    let current = true;
    loadSessions(startDate, endDate).then(({ projects, sessions }) => {
      if (!current) return;
      setProjects(projects);
      setSessions(sessions);
      setLoaded(request);
    });
    return () => {
      current = false;
    };
  }, [startDate, endDate, request, setProjects]);

  // Scroll to top of content area on page change
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [currentPage]);

  const handleAddSession = async (data: {
    project_id: number;
    start_time: string;
    end_time: string;
    duration_seconds: number;
    notes: string;
  }) => {
    await api.sessions.addManual(data);
    setShowModal(false);
    reload();
  };

  const handleEditSession = async (data: {
    project_id: number;
    start_time: string;
    end_time: string;
    duration_seconds: number;
    notes: string;
  }) => {
    if (!editingSession) return;
    await api.sessions.update({ id: editingSession.id, ...data });
    setEditingSession(null);
    reload();
  };

  const handleDelete = async () => {
    if (!confirmDeleteId) return;
    await api.sessions.delete(confirmDeleteId);
    setConfirmDeleteId(null);
    reload();
  };

  const filtered =
    selectedProject === "all"
      ? sessions
      : sessions.filter((s) => s.project_id === selectedProject);

  const total = filtered.reduce(
    (acc, s) => acc + billableSecs(s.duration_seconds),
    0,
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize,
  );

  // Day totals calculated on ALL filtered sessions, not just current page
  const dayTotals = filtered.reduce(
    (acc, s) => {
      const date = formatDate(s.start_time);
      acc[date] = (acc[date] || 0) + billableSecs(s.duration_seconds);
      return acc;
    },
    {} as Record<string, number>,
  );

  const grouped = paginated.reduce(
    (acc, session) => {
      const date = formatDate(session.start_time);
      if (!acc[date]) acc[date] = [];
      acc[date].push(session);
      return acc;
    },
    {} as Record<string, SessionRow[]>,
  );

  const sortedDates = Object.keys(grouped).sort((a, b) => {
    const [da, ma, ya] = a.split("/").map(Number);
    const [db, mb, yb] = b.split("/").map(Number);
    return (
      new Date(yb, mb - 1, db).getTime() - new Date(ya, ma - 1, da).getTime()
    );
  });

  // "06/06/2026" → "Saturday, 6 June 2026"
  const dayLabel = (date: string) => {
    const [d, m, y] = date.split("/").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  };
  const fmtTime = (d: Date) =>
    d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

  return (
    <div ref={scrollRef} className={`${pageClass} h-full overflow-y-auto`}>
      <PageHeader
        title="Timesheet"
        subtitle={
          <span className="tabular-nums">
            {filtered.length} session{filtered.length !== 1 ? "s" : ""} ·{" "}
            {formatHoursMinutes(total)}
          </span>
        }
        actions={
          <button
            onClick={() => setShowModal(true)}
            disabled={projects.length === 0}
            className={btn.dark}
          >
            <Plus size={16} strokeWidth={2.25} />
            Add session
          </button>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3">
        <Field
          label="Project"
          htmlFor="ts-project"
          className="min-w-[200px] flex-[1_1_220px]"
        >
          <Select
            id="ts-project"
            value={selectedProject}
            onChange={(e) =>
              setSelectedProject(
                e.target.value === "all" ? "all" : Number(e.target.value),
              )
            }
          >
            <option value="all">All projects</option>
            {projects.map((p) => {
              const label = p.is_active ? p.name : `${p.name} (archived)`;
              return (
                <option key={p.id} value={p.id}>
                  {label.length > 75 ? label.slice(0, 75) + "…" : label}
                </option>
              );
            })}
          </Select>
        </Field>

        <Field label="Period" htmlFor="ts-from">
          <div className="flex h-10 items-center rounded-lg border border-field bg-surface pr-1 transition-colors focus-within:border-accent focus-within:ring-3 focus-within:ring-accent/15 hover:border-ink/25">
            <input
              id="ts-from"
              type="date"
              aria-label="From"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="h-full bg-transparent px-3 text-sm focus:outline-none"
            />
            <span className="text-faint">–</span>
            <input
              type="date"
              aria-label="To"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="h-full bg-transparent px-3 text-sm focus:outline-none"
            />
          </div>
        </Field>

        <Field label="Per page" htmlFor="ts-page-size" className="w-24">
          <Select
            id="ts-page-size"
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
          >
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </Select>
        </Field>
      </div>

      {/* Sessions */}
      {loading ? (
        <div className="flex h-40 items-center justify-center text-sm text-faint">
          Loading…
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-field px-6 py-14 text-center">
          <Clock size={28} strokeWidth={1.5} className="mb-3 text-faint" />
          <p className="text-sm font-semibold">No sessions in this period</p>
          <p className="mt-1 text-sm text-muted">
            Change the filters or add a session manually.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {sortedDates.map((date) => {
            const daySessions = grouped[date];
            return (
              <section
                key={date}
                aria-label={dayLabel(date)}
                className="flex shrink-0 flex-col gap-2"
              >
                <div className="flex items-baseline justify-between px-1">
                  <h2 className="text-[13px] font-semibold text-ink-2">
                    {dayLabel(date)}
                  </h2>
                  <span className="text-[13px] font-semibold text-muted tabular-nums">
                    {formatHoursMinutes(dayTotals[date] || 0)}
                  </span>
                </div>

                <div className="rounded-xl border border-line">
                  {daySessions.map((session) => {
                    const start = new Date(session.start_time);
                    const billable = billableSecs(session.duration_seconds);
                    const end = new Date(start.getTime() + billable * 1000);
                    // Overnight manual sessions end on a later day
                    const nextDay =
                      toDateInputValue(end) !== toDateInputValue(start);
                    return (
                      <div
                        key={session.id}
                        className="grid grid-cols-[100px_minmax(0,1fr)_auto_64px_40px] items-center gap-4 border-b border-line-soft py-1 pl-5 pr-2 last:border-b-0"
                      >
                        <span className="text-[13px] text-muted tabular-nums">
                          {session.end_time ? (
                            <>
                              {fmtTime(start)} – {fmtTime(end)}
                              {nextDay && (
                                <sup className="ml-0.5 text-[10px]">+1</sup>
                              )}
                            </>
                          ) : (
                            <span className="font-medium text-accent">
                              {fmtTime(start)} – now
                            </span>
                          )}
                        </span>

                        <span className="flex min-w-0 items-center gap-2.5 py-1.5">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: session.color }}
                          />
                          <span className="flex min-w-0 flex-col">
                            <span className="truncate text-sm font-medium">
                              {session.project_name}
                            </span>
                            {session.notes && (
                              <span className="truncate text-xs text-muted">
                                {session.notes}
                              </span>
                            )}
                          </span>
                        </span>

                        <span>
                          {!!session.is_manual && (
                            <span className="flex h-[22px] items-center rounded-full bg-subtle px-2 text-[11px] font-semibold text-ink-3">
                              Manual
                            </span>
                          )}
                        </span>

                        <span className="text-right text-sm font-semibold tabular-nums">
                          {session.end_time
                            ? formatHoursMinutes(billable)
                            : "—"}
                        </span>

                        <ActionMenu
                          label="Session actions"
                          items={[
                            {
                              label: "Edit",
                              icon: Pencil,
                              onClick: () => setEditingSession(session),
                              disabled: !session.end_time,
                              title: session.end_time
                                ? undefined
                                : "Stop the timer to edit this session",
                            },
                            {
                              label: "Delete",
                              icon: Trash2,
                              danger: true,
                              onClick: () => setConfirmDeleteId(session.id),
                            },
                          ]}
                        />
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {!loading && filtered.length > 0 && totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted tabular-nums">
            Showing {(currentPage - 1) * pageSize + 1}–
            {Math.min(currentPage * pageSize, filtered.length)} of{" "}
            {filtered.length} sessions
          </p>
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onChange={setCurrentPage}
          />
        </div>
      )}

      {/* Add Session Modal */}
      {showModal && (
        <AddSessionModal
          projects={projects}
          onClose={() => setShowModal(false)}
          onSave={handleAddSession}
        />
      )}

      {/* Edit Session Modal */}
      {editingSession && (
        <AddSessionModal
          projects={projects}
          onClose={() => setEditingSession(null)}
          onSave={handleEditSession}
          initialValues={{
            id: editingSession.id,
            project_id: editingSession.project_id,
            start_time: editingSession.start_time,
            end_time: editingSession.end_time!,
            notes: editingSession.notes,
          }}
        />
      )}

      {/* Confirm Delete Modal */}
      {confirmDeleteId && (
        <ConfirmModal
          message="Delete this session?"
          detail="This cannot be undone."
          confirmLabel="Delete"
          danger
          onConfirm={handleDelete}
          onCancel={() => setConfirmDeleteId(null)}
        />
      )}
    </div>
  );
}

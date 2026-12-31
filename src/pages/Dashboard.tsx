import { useState, useEffect } from "react";
import { Plus, Square } from "lucide-react";
import { api, onRecoveryComplete } from "../utils/api";
import { useAppStore } from "../store/useAppStore";
import { useTimer } from "../hooks/useTimer";
import ProjectRow, { PROJECT_GRID } from "../components/ProjectRow";
import ProjectModal, { ProjectData } from "../components/ProjectModal";
import ConfirmModal from "../components/ConfirmModal";
import { Project } from "../types";
import { btn } from "../components/styles";
import {
  billableSecs,
  formatHoursMinutes,
  formatSeconds,
  roundMoney,
  toDateInputValue,
} from "../utils/dateUtils";

// A running session is billed from its first minute, rounded up per minute
const liveBillableSecs = (elapsed: number) =>
  Math.max(Math.ceil(elapsed / 60) * 60, 60);

// The active projects, and the duration of each session started today per
// project: not summed, so the minute ceiling applies per session, as in Reports.
async function loadToday(today: string) {
  const projects = (await api.projects.getAll()) as Project[];

  const dayStart = new Date(`${today}T00:00:00`);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  const sessions = (await api.sessions.getByDateRange(
    dayStart.toISOString(),
    dayEnd.toISOString(),
  )) as { project_id: number; duration_seconds: number }[];

  const durations: Record<number, number[]> = {};
  sessions.forEach((s) => {
    if (!durations[s.project_id]) durations[s.project_id] = [];
    durations[s.project_id].push(s.duration_seconds);
  });
  return { projects, durations };
}

export default function Dashboard() {
  const { projects, setProjects, addProject, updateProject } = useAppStore();
  const { activeTimer, elapsed, start, stop, isRunning } = useTimer();
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [confirmArchiveId, setConfirmArchiveId] = useState<number | null>(null);
  const [sessionDurations, setSessionDurations] = useState<
    Record<number, number[]>
  >({});
  const [loading, setLoading] = useState(true);

  // Local date, refreshed periodically so the totals roll over at midnight
  const [today, setToday] = useState(() => toDateInputValue(new Date()));
  useEffect(() => {
    const interval = setInterval(
      () => setToday(toDateInputValue(new Date())),
      30_000,
    );
    return () => clearInterval(interval);
  }, []);

  // Reload whenever the running session changes (start, stop, switch and
  // midnight split all move time between sessions), after an archive, and
  // after a timer left running is recovered. Only the first load shows the
  // loading state; reloads update in place.
  const activeSessionId = activeTimer?.sessionId;
  const [reloads, setReloads] = useState(0);
  const reload = () => setReloads((n) => n + 1);

  useEffect(() => {
    let current = true;
    loadToday(today).then(({ projects, durations }) => {
      if (!current) return;
      setProjects(projects);
      setSessionDurations(durations);
      setLoading(false);
    });
    return () => {
      current = false;
    };
  }, [today, setProjects, activeSessionId, reloads]);

  useEffect(() => onRecoveryComplete(() => setReloads((n) => n + 1)), []);

  const handleCreateProject = async (data: ProjectData) => {
    const newProject = (await api.projects.create(data)) as Project;
    addProject(newProject);
    setShowAddModal(false);
  };

  const handleEditProject = async (data: ProjectData) => {
    if (!editingProject) return;
    const updated = (await api.projects.update({
      id: editingProject.id,
      ...data,
    })) as Project;
    updateProject(updated);
    setEditingProject(null);
  };

  const handleArchive = async () => {
    if (!confirmArchiveId) return;
    if (isRunning(confirmArchiveId)) await stop();
    await api.projects.archive(confirmArchiveId);
    setConfirmArchiveId(null);
    reload();
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-faint">
        Loading…
      </div>
    );
  }

  // ─── TODAY'S TOTALS ────────────────────────────────────

  const todayByProject = projects.map((project) => {
    const completed = (sessionDurations[project.id] || []).reduce(
      (acc, s) => acc + billableSecs(s),
      0,
    );
    const secs =
      completed + (isRunning(project.id) ? liveBillableSecs(elapsed) : 0);
    return {
      project,
      secs,
      amount: roundMoney((secs / 3600) * project.hourly_rate),
    };
  });

  const trackedToday = todayByProject.reduce((acc, p) => acc + p.secs, 0);

  // Projects can bill in different currencies: never sum across them
  const earnedByCurrency = todayByProject.reduce(
    (acc, p) => {
      if (p.project.hourly_rate > 0)
        acc[p.project.currency] = roundMoney(
          (acc[p.project.currency] || 0) + p.amount,
        );
      return acc;
    },
    {} as Record<string, number>,
  );
  const earnedToday = Object.entries(earnedByCurrency)
    .map(([currency, amount]) => `${currency} ${amount.toFixed(2)}`)
    .join(" + ");

  const runningProject = activeTimer
    ? projects.find((p) => p.id === activeTimer.projectId)
    : undefined;
  const sessionAmount = runningProject
    ? roundMoney(
        (liveBillableSecs(elapsed) / 3600) * runningProject.hourly_rate,
      )
    : 0;

  return (
    <div className="flex flex-col gap-7 px-6 pb-10 pt-8 lg:px-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[26px] font-semibold leading-8 tracking-tight">
            Today
          </h1>
          <p className="text-sm text-muted">
            {new Date(`${today}T12:00:00`).toLocaleDateString("en-GB", {
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
        </div>
        <button onClick={() => setShowAddModal(true)} className={btn.dark}>
          <Plus size={16} strokeWidth={2.25} />
          New project
        </button>
      </div>

      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-field px-6 py-16 text-center">
          <p className="text-base font-semibold">No projects yet</p>
          <p className="mt-1 text-sm text-muted">
            Create your first project to start tracking time.
          </p>
          <button
            onClick={() => setShowAddModal(true)}
            className={`${btn.dark} mt-6`}
          >
            <Plus size={16} strokeWidth={2.25} />
            New project
          </button>
        </div>
      ) : (
        <>
          {/* Timer + today's totals */}
          <div className="flex flex-wrap gap-4">
            {activeTimer && runningProject ? (
              <section
                aria-label="Running timer"
                className="flex flex-[2_1_420px] flex-wrap items-center justify-between gap-6 rounded-xl border border-accent/20 bg-accent/[0.06] py-6 pl-7 pr-6"
              >
                <div className="flex min-w-0 flex-col gap-1.5">
                  <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.08em] text-accent">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-accent ring-4 ring-accent/20" />
                    Running
                  </span>
                  <span className="truncate text-lg font-semibold tracking-tight">
                    {runningProject.name}
                  </span>
                  <span className="text-[13px] text-muted">
                    {[
                      runningProject.client_name,
                      runningProject.hourly_rate > 0 &&
                        `${runningProject.currency} ${runningProject.hourly_rate}/hr`,
                      `started ${activeTimer.startTime.toLocaleTimeString(
                        "en-GB",
                        { hour: "2-digit", minute: "2-digit" },
                      )}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </div>
                <div className="flex items-center gap-6">
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="text-5xl font-semibold leading-[52px] tracking-tight tabular-nums">
                      {formatSeconds(elapsed)}
                    </span>
                    {runningProject.hourly_rate > 0 && (
                      <span className="text-[13px] text-muted tabular-nums">
                        {runningProject.currency} {sessionAmount.toFixed(2)}{" "}
                        this session
                      </span>
                    )}
                  </div>
                  <button
                    onClick={stop}
                    aria-label="Stop timer"
                    title="Stop timer"
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-ink text-white shadow-[0_4px_12px_rgba(28,27,25,0.18)] transition-colors hover:bg-ink-2"
                  >
                    <Square size={18} fill="currentColor" strokeWidth={0} />
                  </button>
                </div>
              </section>
            ) : (
              <section
                aria-label="Timer"
                className="flex flex-[2_1_420px] flex-wrap items-center justify-between gap-6 rounded-xl border border-line bg-canvas/60 py-6 pl-7 pr-6"
              >
                <div className="flex flex-col gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-faint">
                    No timer running
                  </span>
                  <span className="text-lg font-semibold tracking-tight">
                    Start a timer
                  </span>
                  <span className="text-[13px] text-muted">
                    Press the play button next to a project below.
                  </span>
                </div>
                <span className="text-5xl font-semibold leading-[52px] tracking-tight text-faint/60 tabular-nums">
                  00:00:00
                </span>
              </section>
            )}

            {/* Stacked beside the timer, side by side when it wraps below */}
            <div className="flex flex-[1_1_220px] flex-wrap gap-4">
              <div className="flex flex-[1_1_180px] flex-col justify-center gap-1 rounded-xl border border-line px-5 py-4">
                <span className="text-xs font-medium text-muted">
                  Tracked today
                </span>
                <span className="text-[22px] font-semibold tracking-tight tabular-nums">
                  {formatHoursMinutes(trackedToday)}
                </span>
              </div>
              <div className="flex flex-[1_1_180px] flex-col justify-center gap-1 rounded-xl border border-line px-5 py-4">
                <span className="text-xs font-medium text-muted">
                  Earned today
                </span>
                <span className="text-[22px] font-semibold tracking-tight tabular-nums">
                  {earnedToday || "—"}
                </span>
              </div>
            </div>
          </div>

          {/* Projects */}
          <section aria-label="Projects" className="flex flex-col gap-3">
            <div className="flex items-baseline gap-2">
              <h2 className="text-[15px] font-semibold">Projects</h2>
              <span className="text-[13px] text-faint">
                {projects.length} active
              </span>
            </div>

            <div className="rounded-xl border border-line">
              <div
                className={`${PROJECT_GRID} border-b border-line-soft py-2.5 pl-5 pr-3 text-xs font-medium text-faint`}
              >
                <span>Project</span>
                <span className="hidden text-right lg:block">Rate</span>
                <span className="text-right">Today</span>
                <span className="text-right">Earned</span>
                <span />
              </div>
              {todayByProject.map(({ project, secs, amount }) => (
                <ProjectRow
                  key={project.id}
                  project={project}
                  todaySecs={secs}
                  todayAmount={amount}
                  isRunning={isRunning(project.id)}
                  isOtherRunning={!!activeTimer && !isRunning(project.id)}
                  onStart={() => start(project.id)}
                  onEdit={() => setEditingProject(project)}
                  onArchive={() => setConfirmArchiveId(project.id)}
                />
              ))}
            </div>
          </section>
        </>
      )}

      {showAddModal && (
        <ProjectModal
          onClose={() => setShowAddModal(false)}
          onSave={handleCreateProject}
        />
      )}

      {editingProject && (
        <ProjectModal
          project={editingProject}
          onClose={() => setEditingProject(null)}
          onSave={handleEditProject}
        />
      )}

      {confirmArchiveId && (
        <ConfirmModal
          message="Archive this project?"
          detail={
            isRunning(confirmArchiveId)
              ? "Its running timer will be stopped. Session data stays available in Timesheet and Reports."
              : "Your session data will be preserved and remain accessible in Timesheet and Reports."
          }
          confirmLabel="Archive"
          onConfirm={handleArchive}
          onCancel={() => setConfirmArchiveId(null)}
        />
      )}
    </div>
  );
}

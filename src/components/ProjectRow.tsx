import { Play, Pencil, Archive } from "lucide-react";
import { formatHoursMinutes } from "../utils/dateUtils";
import { Project } from "../types";
import { ActionMenu } from "./ui";

interface Props {
  project: Project;
  todaySecs: number;
  todayAmount: number;
  isRunning: boolean;
  isOtherRunning: boolean;
  onStart: () => void;
  onEdit: () => void;
  onArchive: () => void;
}

// Shared with the header row in Dashboard. Rate is hidden on narrow windows.
export const PROJECT_GRID =
  "grid grid-cols-[minmax(0,1fr)_64px_96px_112px] lg:grid-cols-[minmax(0,1fr)_110px_90px_120px_112px] items-center gap-4";

export default function ProjectRow({
  project,
  todaySecs,
  todayAmount,
  isRunning,
  isOtherRunning,
  onStart,
  onEdit,
  onArchive,
}: Props) {
  const startLabel = isOtherRunning
    ? `Switch timer to ${project.name}`
    : `Start timer on ${project.name}`;

  return (
    <div
      className={`${PROJECT_GRID} border-b border-line-soft py-2 pl-5 pr-3 last:rounded-b-xl last:border-b-0 ${
        isRunning ? "bg-accent/[0.06]" : ""
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: project.color }}
        />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-semibold">{project.name}</span>
          {project.client_name && (
            <span className="truncate text-xs text-muted">
              {project.client_name}
            </span>
          )}
        </div>
      </div>

      <span className="hidden text-right text-[13px] text-muted lg:block">
        {project.hourly_rate > 0
          ? `${project.currency} ${project.hourly_rate}/hr`
          : "—"}
      </span>
      <span className="text-right text-sm font-medium tabular-nums">
        {formatHoursMinutes(todaySecs)}
      </span>
      <span className="text-right text-sm font-semibold tabular-nums">
        {project.hourly_rate > 0
          ? `${project.currency} ${todayAmount.toFixed(2)}`
          : "—"}
      </span>

      <div className="flex items-center justify-end gap-1">
        {isRunning ? (
          <span className="flex h-6 items-center rounded-full border border-accent/20 bg-surface px-2 text-[11px] font-semibold text-accent">
            Running
          </span>
        ) : (
          <button
            onClick={onStart}
            aria-label={startLabel}
            title={startLabel}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:border-ink/30 hover:bg-subtle"
          >
            <Play size={14} fill="currentColor" strokeWidth={0} />
          </button>
        )}

        <ActionMenu
          label={`More actions for ${project.name}`}
          items={[
            { label: "Edit", icon: Pencil, onClick: onEdit },
            { label: "Archive", icon: Archive, onClick: onArchive },
          ]}
        />
      </div>
    </div>
  );
}

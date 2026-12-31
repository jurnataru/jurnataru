import { useState } from "react";
import { Project } from "../types";
import { toDateInputValue } from "../utils/dateUtils";
import Modal from "./Modal";
import { btn, inputClass } from "./styles";
import { Field, Select } from "./ui";

interface InitialValues {
  id: number;
  project_id: number;
  start_time: string;
  end_time: string;
  notes: string;
}

interface Props {
  projects: Project[];
  onClose: () => void;
  onSave: (data: {
    project_id: number;
    start_time: string;
    end_time: string;
    duration_seconds: number;
    notes: string;
  }) => void;
  initialValues?: InitialValues;
}

export default function AddSessionModal({
  projects,
  onClose,
  onSave,
  initialValues,
}: Props) {
  const isEditing = !!initialValues;

  // When editing, extract local date and time from existing ISO strings
  const parseDate = (iso: string) => toDateInputValue(new Date(iso));
  const parseTime = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
    });

  const [projectId, setProjectId] = useState<number>(
    initialValues?.project_id ?? projects[0]?.id ?? 0,
  );
  const [date, setDate] = useState(
    initialValues
      ? parseDate(initialValues.start_time)
      : toDateInputValue(new Date()),
  );
  const [startTime, setStartTime] = useState(
    initialValues ? parseTime(initialValues.start_time) : "09:00",
  );
  const [endTime, setEndTime] = useState(
    initialValues ? parseTime(initialValues.end_time) : "10:00",
  );
  const [notes, setNotes] = useState(initialValues?.notes ?? "");
  const [error, setError] = useState("");

  // "HH:mm" strings compare correctly as text
  const endsNextDay = !!startTime && !!endTime && endTime < startTime;

  const handleSave = () => {
    if (!date || !startTime || !endTime) {
      setError("Please fill in date, start time and end time.");
      return;
    }
    if (endTime === startTime) {
      setError("End time must be different from start time.");
      return;
    }

    const start = new Date(`${date}T${startTime}:00`);
    const end = new Date(`${date}T${endTime}:00`);
    // An end time earlier than the start means the session ran past midnight
    if (endsNextDay) end.setDate(end.getDate() + 1);

    const durationSeconds = Math.floor(
      (end.getTime() - start.getTime()) / 1000,
    );

    onSave({
      project_id: projectId,
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      duration_seconds: durationSeconds,
      notes: notes.trim(),
    });
  };

  return (
    <Modal
      title={isEditing ? "Edit session" : "Add session"}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className={btn.secondary}>
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!projectId}
            className={btn.dark}
          >
            {isEditing ? "Save changes" : "Add session"}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Project" htmlFor="session-project">
          <Select
            id="session-project"
            value={projectId}
            onChange={(e) => setProjectId(Number(e.target.value))}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.is_active ? p.name : `${p.name} (archived)`}
              </option>
            ))}
          </Select>
        </Field>

        <Field label="Date" htmlFor="session-date">
          <input
            id="session-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={inputClass}
          />
        </Field>

        <div className="flex gap-3">
          <Field label="Start" htmlFor="session-start" className="flex-1">
            <input
              id="session-start"
              type="time"
              value={startTime}
              onChange={(e) => {
                setStartTime(e.target.value);
                setError("");
              }}
              className={`${inputClass} tabular-nums`}
            />
          </Field>
          <Field label="End" htmlFor="session-end" className="flex-1">
            <input
              id="session-end"
              type="time"
              value={endTime}
              onChange={(e) => {
                setEndTime(e.target.value);
                setError("");
              }}
              className={`${inputClass} tabular-nums`}
            />
          </Field>
        </div>

        {error ? (
          <p role="alert" className="-mt-2 text-sm text-red-700">
            {error}
          </p>
        ) : (
          endsNextDay && (
            <p className="-mt-2 text-xs text-muted">
              Ends the next day ({startTime} – {endTime} +1).
            </p>
          )
        )}

        <Field label="Notes" htmlFor="session-notes">
          <input
            id="session-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSave()}
            placeholder="e.g. Homepage layout"
            className={inputClass}
          />
        </Field>
      </div>
    </Modal>
  );
}

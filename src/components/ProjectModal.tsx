import { useState, useEffect } from "react";
import { Check } from "lucide-react";
import { Project } from "../types";
import { api } from "../utils/api";
import Modal from "./Modal";
import { btn, inputClass, textareaClass } from "./styles";
import { Field, Select } from "./ui";

const COLORS = [
  { value: "#3B82F6", name: "Blue" },
  { value: "#10B981", name: "Green" },
  { value: "#F59E0B", name: "Amber" },
  { value: "#EF4444", name: "Red" },
  { value: "#8B5CF6", name: "Violet" },
  { value: "#EC4899", name: "Pink" },
  { value: "#06B6D4", name: "Cyan" },
  { value: "#84CC16", name: "Lime" },
];

const CURRENCIES = [
  "GBP",
  "EUR",
  "USD",
  "CAD",
  "AUD",
  "CHF",
  "JPY",
  "SEK",
  "NOK",
  "DKK",
];

export interface ProjectData {
  name: string;
  client_name: string;
  client_details: string;
  hourly_rate: number;
  currency: string;
  color: string;
}

interface Props {
  // Editing when given, creating otherwise
  project?: Project;
  onClose: () => void;
  onSave: (data: ProjectData) => void;
}

export default function ProjectModal({ project, onClose, onSave }: Props) {
  const [name, setName] = useState(project?.name ?? "");
  const [clientName, setClientName] = useState(project?.client_name ?? "");
  const [clientDetails, setClientDetails] = useState(
    project?.client_details ?? "",
  );
  const [hourlyRate, setHourlyRate] = useState(
    project ? String(project.hourly_rate) : "",
  );
  const [currency, setCurrency] = useState(project?.currency ?? "GBP");
  const [color, setColor] = useState(project?.color ?? COLORS[0].value);

  // New projects start in the default currency chosen in Settings
  useEffect(() => {
    if (project) return;
    api.settings.getAll().then((s) => {
      const settings = s as Record<string, string>;
      if (settings.default_currency) setCurrency(settings.default_currency);
    });
  }, [project]);

  const handleSave = () => {
    if (!name.trim()) return;
    onSave({
      name: name.trim(),
      client_name: clientName.trim(),
      client_details: clientDetails.trim(),
      hourly_rate: parseFloat(hourlyRate) || 0,
      currency,
      color,
    });
  };

  return (
    <Modal
      title={project ? "Edit project" : "New project"}
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose} className={btn.secondary}>
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={!name.trim()}
            className={btn.dark}
          >
            {project ? "Save changes" : "Create project"}
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Project name" htmlFor="project-name">
          <input
            id="project-name"
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSave()}
            placeholder="e.g. Website Redesign"
            className={inputClass}
          />
        </Field>

        <Field label="Client name" htmlFor="project-client">
          <input
            id="project-client"
            type="text"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="e.g. Acme Ltd"
            className={inputClass}
          />
        </Field>

        <Field
          label="Client details"
          htmlFor="project-client-details"
          hint="Printed under “Bill to” on invoices: name, address, tax number."
        >
          <textarea
            id="project-client-details"
            value={clientDetails}
            onChange={(e) => setClientDetails(e.target.value)}
            placeholder={"e.g.\nAcme Ltd\n123 High Street\nLondon EC1A 1BB"}
            rows={4}
            className={`${textareaClass} resize-none`}
          />
        </Field>

        <div className="flex gap-3">
          <Field label="Hourly rate" htmlFor="project-rate" className="flex-1">
            <input
              id="project-rate"
              type="number"
              value={hourlyRate}
              onChange={(e) => setHourlyRate(e.target.value)}
              placeholder="0"
              min="0"
              className={`${inputClass} tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none`}
            />
          </Field>
          <Field label="Currency" htmlFor="project-currency" className="w-28">
            <Select
              id="project-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted">Color</span>
          <div role="radiogroup" aria-label="Color" className="flex gap-1">
            {COLORS.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={color === c.value}
                aria-label={c.name}
                onClick={() => setColor(c.value)}
                className="flex h-9 w-9 items-center justify-center rounded-full"
              >
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full transition-shadow ${
                    color === c.value
                      ? "ring-2 ring-ink ring-offset-2 ring-offset-surface"
                      : ""
                  }`}
                  style={{ backgroundColor: c.value }}
                >
                  {color === c.value && (
                    <Check size={14} strokeWidth={3} className="text-white" />
                  )}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}

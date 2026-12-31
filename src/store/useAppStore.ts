import { create } from "zustand";
import { Project, Session, ActiveTimer } from "../types";

interface AppState {
  projects: Project[];
  sessions: Session[];
  activeTimer: ActiveTimer | null;

  setProjects: (projects: Project[]) => void;
  addProject: (project: Project) => void;
  updateProject: (project: Project) => void;

  setSessions: (sessions: Session[]) => void;
  addSession: (session: Session) => void;

  startTimer: (timer: ActiveTimer) => void;
  stopTimer: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  projects: [],
  sessions: [],
  activeTimer: null,

  setProjects: (projects) => set({ projects }),
  addProject: (project) =>
    set((state) => ({
      projects: [...state.projects, project],
    })),
  updateProject: (project) =>
    set((state) => ({
      projects: state.projects.map((p) => (p.id === project.id ? project : p)),
    })),

  setSessions: (sessions) => set({ sessions }),
  addSession: (session) =>
    set((state) => ({
      sessions: [...state.sessions, session],
    })),

  startTimer: (timer) => set({ activeTimer: timer }),
  stopTimer: () => set({ activeTimer: null }),
}));

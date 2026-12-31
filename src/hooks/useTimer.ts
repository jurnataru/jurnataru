import { useState, useEffect } from "react";
import { api } from "../utils/api";
import { useAppStore } from "../store/useAppStore";
import { msUntilMidnight } from "../utils/dateUtils";

const MIDNIGHT_CHECK_MS = 15_000;

export const useTimer = () => {
  const { activeTimer, startTimer, stopTimer } = useAppStore();
  // While a timer runs, the clock moves on every second and the elapsed time
  // follows from it; a timer started since the last tick counts from zero.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!activeTimer) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [activeTimer]);
  const elapsed = activeTimer
    ? Math.max(0, Math.floor((now - activeTimer.startTime.getTime()) / 1000))
    : 0;

  // Starting another project while a timer runs switches to it
  const start = async (projectId: number) => {
    if (activeTimer?.projectId === projectId) return;
    if (activeTimer) await api.sessions.stop(activeTimer.sessionId);
    const session = (await api.sessions.start(projectId)) as { id: number };
    startTimer({
      projectId,
      sessionId: session.id,
      startTime: new Date(),
    });
  };

  const stop = async () => {
    if (!activeTimer) return;
    await api.sessions.stop(activeTimer.sessionId);
    stopTimer();
  };

  return {
    activeTimer,
    elapsed,
    start,
    stop,
    isRunning: (projectId: number) => activeTimer?.projectId === projectId,
  };
};

// Keeps the running session within a single day. Mounted once in App so it
// works on every page, and polls instead of relying on a single timeout so
// it still catches up after the computer wakes from sleep.
export const useMidnightSplit = () => {
  const activeTimer = useAppStore((s) => s.activeTimer);
  const startTimer = useAppStore((s) => s.startTimer);

  useEffect(() => {
    if (!activeTimer) return;

    const midnight =
      activeTimer.startTime.getTime() + msUntilMidnight(activeTimer.startTime);
    let cancelled = false;
    let splitting = false;

    const check = async () => {
      if (splitting || Date.now() < midnight) return;
      splitting = true;
      const current = (await api.sessions.splitAtMidnight(
        activeTimer.sessionId,
      )) as { id: number; start_time: string; end_time: string | null } | null;
      if (!current || current.end_time) return;
      // The user stopped the timer while splitting: close the new session too
      if (cancelled) {
        await api.sessions.stop(current.id);
        return;
      }
      startTimer({
        projectId: activeTimer.projectId,
        sessionId: current.id,
        startTime: new Date(current.start_time),
      });
    };

    check();
    const interval = setInterval(check, MIDNIGHT_CHECK_MS);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [activeTimer, startTimer]);
};

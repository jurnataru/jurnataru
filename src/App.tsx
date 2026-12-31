import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Clock,
  FileText,
  Settings as SettingsIcon,
  HelpCircle,
  ScrollText,
  X,
} from "lucide-react";
import Dashboard from "./pages/Dashboard";
import Timesheet from "./pages/Timesheet";
import Reports from "./pages/Reports";
import Settings from "./pages/Settings";
import { api } from "./utils/api";
import { useMidnightSplit } from "./hooks/useTimer";

type Page = "dashboard" | "timesheet" | "reports" | "settings";

// macOS keeps its traffic lights at the top left of the custom title bar
const isMac = navigator.userAgent.includes("Macintosh");

const navItems = [
  { id: "dashboard" as Page, label: "Dashboard", icon: LayoutDashboard },
  { id: "timesheet" as Page, label: "Timesheet", icon: Clock },
  { id: "reports" as Page, label: "Reports", icon: FileText },
  { id: "settings" as Page, label: "Settings", icon: SettingsIcon },
];

export default function App() {
  const [currentPage, setCurrentPage] = useState<Page>("dashboard");
  const [version, setVersion] = useState("");
  const [updatedVersion, setUpdatedVersion] = useState<string | null>(null);

  useMidnightSplit();

  useEffect(() => {
    api.getVersion().then(setVersion);
    api.checkUpdateNotification().then((v) => {
      if (v) setUpdatedVersion(v);
    });
  }, []);

  const renderPage = () => {
    switch (currentPage) {
      case "dashboard":
        return <Dashboard />;
      case "timesheet":
        return <Timesheet />;
      case "reports":
        return <Reports />;
      case "settings":
        return <Settings />;
    }
  };

  return (
    <div className="flex h-screen flex-col bg-canvas text-ink">
      {/* Title bar */}
      <div
        className={`app-drag flex h-9 shrink-0 items-center gap-2 text-xs font-semibold text-muted ${
          isMac ? "pl-20" : "pl-4"
        }`}
      >
        {/* From public/, next to index.html both in development and in the built app. */}
        <img src="./icon.svg" alt="" className="h-3.5 w-3.5 rounded" />
        Jurnataru
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Sidebar */}
        <aside className="flex w-56 shrink-0 flex-col px-3 pb-4 pt-2">
          <nav aria-label="Main" className="flex flex-col gap-0.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = currentPage === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setCurrentPage(item.id)}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex h-10 w-full items-center gap-3 rounded-lg px-3 text-sm transition-colors ${
                    isActive
                      ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgba(28,27,25,0.08)]"
                      : "font-medium text-ink-3 hover:bg-black/[0.04] hover:text-ink"
                  }`}
                >
                  <Icon
                    size={18}
                    strokeWidth={1.75}
                    className={isActive ? "text-accent" : ""}
                  />
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex-1" />

          <div className="flex items-center justify-between pl-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[11px] text-faint">
                {version ? `Jurnataru ${version}` : "Jurnataru"}
              </span>
            </div>
            <div className="flex">
              <button
                onClick={() => api.openLicense()}
                aria-label="License (GPL-3.0)"
                title="License (GPL-3.0)"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-black/[0.04] hover:text-ink"
              >
                <ScrollText size={16} strokeWidth={1.75} />
              </button>
              <button
                onClick={() => api.openHelp(currentPage)}
                aria-label="Help"
                title="Help"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition-colors hover:bg-black/[0.04] hover:text-ink"
              >
                <HelpCircle size={16} strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </aside>

        {/* Content */}
        <main className="mb-2 mr-2 flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-line bg-surface">
          {updatedVersion && (
            <div className="flex items-center justify-between border-b border-line-soft bg-accent/[0.06] px-5 py-2 text-sm text-ink-2">
              <span>
                Jurnataru has been updated to version {updatedVersion}.
              </span>
              <button
                onClick={() => setUpdatedVersion(null)}
                aria-label="Dismiss"
                className="flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-black/[0.05] hover:text-ink"
              >
                <X size={14} />
              </button>
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-auto">{renderPage()}</div>
        </main>
      </div>
    </div>
  );
}

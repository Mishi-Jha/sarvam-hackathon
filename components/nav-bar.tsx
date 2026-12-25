import { ListIcon, SettingsIcon, TodayIcon } from "./icons";

export type Tab = "today" | "tasks" | "settings";

const TABS = [
  { id: "today", label: "Today", Icon: TodayIcon },
  { id: "tasks", label: "Tasks", Icon: ListIcon },
  { id: "settings", label: "Settings", Icon: SettingsIcon },
] as const;

export function NavBar({ tab, onTab }: { tab: Tab; onTab: (tab: Tab) => void }) {
  return (
    <nav aria-label="Main" className="relative z-10 flex bg-white px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      {TABS.map(({ id, label, Icon }) => {
        const current = id === tab;
        return (
          <button
            key={id}
            onClick={() => onTab(id)}
            aria-current={current ? "page" : undefined}
            className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-sm ${current ? "font-bold text-ink" : "text-muted"}`}
          >
            <span className={`rounded-full px-5 py-0.5 ${current ? "bg-sun" : ""}`}><Icon className="size-6" /></span>
            {label}
          </button>
        );
      })}
    </nav>
  );
}

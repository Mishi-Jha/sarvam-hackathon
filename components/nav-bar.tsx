import { ListIcon, SettingsIcon, TodayIcon } from "./icons";

export type Tab = "today" | "tasks" | "settings";

const TABS = [
  { id: "today", label: "Today", Icon: TodayIcon },
  { id: "tasks", label: "Tasks", Icon: ListIcon },
  { id: "settings", label: "Settings", Icon: SettingsIcon },
] as const;

export function NavBar({ tab, onTab }: { tab: Tab; onTab: (tab: Tab) => void }) {
  return (
    <nav aria-label="Main" className="flex">
      {TABS.map(({ id, label, Icon }) => {
        const current = id === tab;
        return (
          <button
            key={id}
            onClick={() => onTab(id)}
            aria-current={current ? "page" : undefined}
            className={`flex min-h-13 flex-1 flex-col items-center justify-center text-[0.8125rem] font-semibold ${current ? "text-ink" : "text-muted"}`}
          >
            <span className={`rounded-full px-4 py-0.5 transition-colors ${current ? "bg-sun/45" : ""}`}><Icon className="size-6" /></span>
            {label}
          </button>
        );
      })}
    </nav>
  );
}

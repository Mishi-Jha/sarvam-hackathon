import { ListIcon, SettingsIcon, TodayIcon, WeekIcon } from "./icons";

export type Tab = "today" | "tasks" | "week" | "settings";

const TABS = [
  { id: "today", label: "Today", Icon: TodayIcon },
  { id: "tasks", label: "Tasks", Icon: ListIcon },
  { id: "week", label: "My Week", Icon: WeekIcon },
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
            className={`flex min-h-13 flex-1 flex-col items-center justify-center text-[0.8125rem] font-bold ${current ? "text-ink" : "text-muted"}`}
          >
            <span className={`rounded-lg border-2 px-3.5 py-0.5 ${current ? "border-ink bg-sun" : "border-transparent"}`}><Icon className="size-6" /></span>
            {label}
          </button>
        );
      })}
    </nav>
  );
}

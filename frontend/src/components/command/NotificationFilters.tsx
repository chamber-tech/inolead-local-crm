import type { NotificationGroup } from "../../types/command";

export function NotificationFilters({ groups, active, onChange }: { groups: NotificationGroup[]; active: string; onChange: (value: string) => void }) {
  return <div className="notificationFilters">
    <button className={active === "all" ? "active" : ""} onClick={() => onChange("all")}>All</button>
    {groups.map((group) => <button key={group.category} className={active === group.category ? "active" : ""} onClick={() => onChange(group.category)}>
      {group.category}<b>{group.count}</b>
    </button>)}
  </div>;
}

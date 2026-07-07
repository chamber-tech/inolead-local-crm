import { useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { commandApi } from "../../api/command.api";
import type { CommandAction, NotificationsResponse } from "../../types/command";
import { NotificationFilters } from "./NotificationFilters";
import { NotificationItem } from "./NotificationItem";

export function NotificationCenter({ onAction }: { onAction: (action: CommandAction) => void }) {
  const [data, setData] = useState<NotificationsResponse | null>(null);
  const [active, setActive] = useState("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = async () => {
    setBusy(true);
    setError("");
    try { setData(await commandApi.notifications()); }
    catch (err) { setError(err instanceof Error ? err.message : "Notifications failed."); }
    finally { setBusy(false); }
  };

  useEffect(() => { load(); }, []);

  const groups = useMemo(() => {
    const source = data?.groups || [];
    return active === "all" ? source : source.filter((group) => group.category === active);
  }, [active, data]);

  const mutate = async (key: string, action: "read" | "dismiss" | "snooze") => {
    if (action === "read") await commandApi.markNotificationRead(key);
    if (action === "dismiss") await commandApi.dismissNotification(key);
    if (action === "snooze") await commandApi.snoozeNotification(key, 24);
    await load();
  };

  return <section className="notificationCenter">
    <div className="notificationHeader">
      <div><h2>Notification Center</h2><p>{data ? `${data.total} active alerts · ${data.unread} unread` : "Local operational alerts"}</p></div>
      <button onClick={load} disabled={busy}><RefreshCw size={15} />Refresh</button>
    </div>
    {data && <NotificationFilters groups={data.groups} active={active} onChange={setActive} />}
    {busy && <div className="commandEmpty">Refreshing local notifications…</div>}
    {error && <div className="commandError">{error}</div>}
    {!busy && !error && groups.length === 0 && <div className="commandEmpty">No active notification in this filter.</div>}
    <div className="notificationGroups">
      {groups.map((group) => <section key={group.category}>
        <header><span>{group.category}</span><b>{group.count}</b></header>
        {group.items.map((item) => <NotificationItem key={item.key} item={item} onAction={onAction} onRead={(key) => mutate(key, "read")} onDismiss={(key) => mutate(key, "dismiss")} onSnooze={(key) => mutate(key, "snooze")} />)}
      </section>)}
    </div>
  </section>;
}

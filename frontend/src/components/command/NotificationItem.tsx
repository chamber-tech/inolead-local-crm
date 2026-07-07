import { ArrowUpRight, Bell, Check, Clock, X } from "lucide-react";
import type { CommandAction, CommandNotification } from "../../types/command";

export function NotificationItem({ item, onAction, onRead, onDismiss, onSnooze }: {
  item: CommandNotification;
  onAction: (action: CommandAction) => void;
  onRead: (key: string) => void;
  onDismiss: (key: string) => void;
  onSnooze: (key: string) => void;
}) {
  return <article className={`notificationItem severity-${item.severity}`}>
    <Bell size={16} />
    <div>
      <header><h3>{item.title}</h3><span>{item.severity}</span></header>
      <p>{item.entity}</p>
      <small>{item.reason}</small>
      <div className="notificationRecommendation">{item.recommendedAction}</div>
      <div className="notificationActions">
        <button onClick={() => onAction(item.primaryAction)}><ArrowUpRight size={14} />{item.primaryAction.label}</button>
        <button onClick={() => onRead(item.key)}><Check size={14} />Read</button>
        <button onClick={() => onSnooze(item.key)}><Clock size={14} />Snooze</button>
        <button onClick={() => onDismiss(item.key)}><X size={14} />Dismiss</button>
      </div>
    </div>
  </article>;
}

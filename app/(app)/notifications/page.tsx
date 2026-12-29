"use client";
import { SectionHead, Empty } from "@/components/ui/Workspace";
import { useState, useMemo } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useNotifications, getNotificationMeta, getNotificationLink } from "@/hooks/useNotifications";
import type { AppNotification } from "@/hooks/useNotifications";
import { useRouter } from "next/navigation";
import {
  CheckCheck,
  Bell as BellIcon,
  Loader2,
  Trash2,
  MessagesSquare,
  Trophy,
  Megaphone,
  ShieldCheck,
  BookOpen,
  MailOpen,
} from "lucide-react";

const categories = [
  { id: "all", label: "All", icon: BellIcon },
  { id: "unread", label: "Unread", icon: MailOpen },
  { id: "social", label: "Social", icon: MessagesSquare },
  { id: "subscriptions", label: "Subscriptions", icon: BookOpen },
  { id: "security", label: "Security", icon: ShieldCheck },
  { id: "milestones", label: "Milestones", icon: Trophy },
  { id: "system", label: "System", icon: Megaphone },
] as const;
type NotifCategory = (typeof categories)[number]["id"];

export default function NotificationsPage() {
  const { user } = useAuth();
  const { notifications, groupedByDate, unreadCount, loading, markAsRead, markAllRead, deleteNotification } =
    useNotifications(user?.uid);
  const [category, setCategory] = useState<NotifCategory>("all");
  const router = useRouter();

  const filteredGroups = useMemo(() => {
    if (category === "all") return groupedByDate;
    return groupedByDate
      .map((g) => ({
        ...g,
        notifications: g.notifications.filter((n) => {
          if (category === "unread") return !n.isRead;
          const meta = getNotificationMeta(n.type);
          return meta.category.toLowerCase() === category;
        }),
      }))
      .filter((g) => g.notifications.length > 0);
  }, [groupedByDate, category]);

  const handleNotifClick = async (notif: AppNotification) => {
    if (!notif.isRead) await markAsRead(notif.id);
    const link = getNotificationLink(notif);
    router.push(link);
  };

  const formatTime = (ts: { seconds: number } | Date) => {
    const date = "seconds" in ts ? new Date(ts.seconds * 1000) : new Date(ts);
    const now = new Date();
    const diff = (now.getTime() - date.getTime()) / 1000;
    if (diff < 60) return "Just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return date.toLocaleDateString("en-NG", { month: "short", day: "numeric" });
  };

  return (
    <div className="alerts-page">
      <SectionHead
        title="Notifications"
        description={
          unreadCount
            ? `${unreadCount} unread ${unreadCount === 1 ? "update" : "updates"}`
            : "You’re up to date."
        }
      >
        {!!unreadCount && (
          <button className="ws-btn soft" onClick={markAllRead}>
            <CheckCheck size={17} />
            Mark all as read
          </button>
        )}
      </SectionHead>
      <div className="ws-tabs">
        {categories.map((c) => (
          <button aria-pressed={category === c.id} key={c.id} onClick={() => setCategory(c.id)}>
            {c.label}
          </button>
        ))}
      </div>
      {loading ? (
        <p role="status" className="p-10 text-center">
          <Loader2 className="inline animate-spin" /> Loading updates…
        </p>
      ) : !filteredGroups.length ? (
        <Empty
          icon={BellIcon}
          title={notifications.length ? "No matching updates" : "No notifications yet"}
          hint="Replies, mentions and account updates will appear here."
        >
          {category !== "all" && (
            <button className="ws-btn soft" onClick={() => setCategory("all")}>
              All notifications
            </button>
          )}
        </Empty>
      ) : (
        filteredGroups.map((group) => (
          <section key={group.label}>
            <h2>{group.label}</h2>
            <div className="ws-box">
              {group.notifications.map((n) => {
                const kind = getNotificationMeta(n.type).category.toLowerCase();
                const Icon = categories.find((c) => c.id === kind)?.icon || BellIcon;
                return (
                  <div className="alert-row" key={n.id} data-read={n.isRead}>
                    <button className="ws-row" onClick={() => handleNotifClick(n)}>
                      <span>
                        <Icon size={20} />
                      </span>
                      <div>
                        {n.message || n.type.replaceAll("_", " ")}
                        <small>
                          {n.createdAt ? formatTime(n.createdAt) : "Just now"}
                          {!n.isRead && " · Unread"}
                        </small>
                      </div>
                    </button>
                    {!n.isRead && (
                      <button
                        aria-label="Mark as read"
                        className="ws-circle"
                        onClick={() => markAsRead(n.id)}
                      >
                        <CheckCheck size={18} />
                      </button>
                    )}
                    <button
                      className="ws-circle"
                      aria-label="Delete notification"
                      onClick={() => deleteNotification(n.id)}
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

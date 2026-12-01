"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Bell,
  BellOff,
  CheckCircle2,
  ChevronRight,
  Clock,
  Trash2,
  XCircle,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { formatLocale } from "@/lib/locale";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type InboxItem = {
  id: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
  /** Where the notification leads (for example the ad), if anywhere. */
  href?: string | null;
  /** Listing status the event is about (ACTIVE, REJECTED, REMOVED…). */
  status?: string | null;
};

const TONE: Record<string, { icon: typeof Bell; className: string }> = {
  ACTIVE: { icon: CheckCircle2, className: "bg-success/10 text-success" },
  REJECTED: { icon: XCircle, className: "bg-destructive/10 text-destructive" },
  REMOVED: { icon: Trash2, className: "bg-destructive/10 text-destructive" },
  PENDING: { icon: Clock, className: "bg-primary/[0.08] text-primary" },
  EXPIRY_SOON: { icon: Clock, className: "bg-warning/15 text-accent-strong" },
  EXPIRED: { icon: Clock, className: "bg-muted text-muted-foreground" },
};

export function Inbox({ items }: { items: InboxItem[] }) {
  const t = useTranslations("dashboard");
  const locale = useLocale();
  const router = useRouter();
  const [rows, setRows] = useState(items);
  const dateFmt = new Intl.DateTimeFormat(formatLocale(locale), {
    dateStyle: "medium",
    timeStyle: "short",
  });

  async function mark(id: string) {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, read: true } : r)),
    );
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
      // Keeps the request alive when the click also navigates away.
      keepalive: true,
    }).catch(() => null);
    // Refresh so the header bell's unread count follows.
    if (res?.ok) router.refresh();
  }

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-xl border border-dashed bg-surface px-6 py-12 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-primary/[0.08] text-primary">
          <BellOff className="size-6" aria-hidden />
        </span>
        <p className="mt-4 max-w-sm text-sm text-muted-foreground">
          {t("notificationsEmpty")}
        </p>
      </div>
    );
  }

  return (
    <ul className="divide-y overflow-hidden rounded-xl border bg-card">
      {rows.map((n) => {
        const tone = (n.status && TONE[n.status]) || {
          icon: Bell,
          className: "bg-primary/[0.08] text-primary",
        };
        const Icon = tone.icon;
        const content = (
          <>
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-full",
                tone.className,
              )}
            >
              <Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-start gap-2">
                <span
                  className={cn(
                    "block text-sm leading-snug",
                    n.read
                      ? "font-medium text-muted-foreground"
                      : "font-semibold text-foreground",
                  )}
                >
                  {n.title}
                </span>
                {!n.read && (
                  <span
                    className="mt-1.5 size-2 shrink-0 rounded-full bg-accent"
                    aria-label={t("unread")}
                  />
                )}
              </span>
              <span className="mt-0.5 block text-sm text-muted-foreground">
                {n.body}
              </span>
              <span className="mt-1 block text-xs text-muted-foreground tabular-nums">
                {dateFmt.format(new Date(n.createdAt))}
              </span>
            </span>
          </>
        );

        return (
          <li key={n.id} className={cn(!n.read && "bg-primary/[0.025]")}>
            {n.href ? (
              <Link
                href={n.href}
                onClick={() => {
                  if (!n.read) void mark(n.id);
                }}
                className="flex items-start gap-3 px-4 py-4 transition-colors hover:bg-muted/60 sm:px-5"
              >
                {content}
                <ChevronRight
                  className="mt-2.5 size-4 shrink-0 text-muted-foreground rtl:rotate-180"
                  aria-hidden
                />
              </Link>
            ) : (
              <div className="flex items-start gap-3 px-4 py-4 sm:px-5">
                {content}
                {!n.read && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void mark(n.id)}
                  >
                    {t("markRead")}
                  </Button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

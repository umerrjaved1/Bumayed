import { Bell } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/**
 * Header bell for signed-in users. The unread count comes from the server
 * render, and the inbox calls router.refresh() after marking items read, so
 * the badge stays in step without polling.
 */
export function NotificationBell({
  count,
  label,
  className,
}: {
  count: number;
  /** Accessible name including the count, e.g. "Notifications, 2 unread". */
  label: string;
  className?: string;
}) {
  const shown = count > 99 ? "99+" : String(count);
  return (
    <Link
      href="/dashboard/notifications"
      aria-label={label}
      className={cn(
        "relative grid size-10 place-items-center rounded-lg text-foreground transition-colors hover:bg-muted md:size-9",
        className,
      )}
    >
      <Bell className="size-[1.15rem]" aria-hidden />
      {count > 0 && (
        <span
          aria-hidden
          className="absolute end-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-[0.65rem] leading-none font-bold text-white tabular-nums ring-2 ring-background"
        >
          {shown}
        </span>
      )}
    </Link>
  );
}

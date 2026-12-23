"use client";

import { useState } from "react";
import {
  ChevronDown,
  Bell,
  Heart,
  LayoutDashboard,
  LayoutList,
  Loader2,
  LogOut,
  UserRound,
} from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export type AccountMenuProps = {
  name: string;
  email?: string | null;
  /** Home of this role: /admin, /dashboard/dealer or /dashboard. */
  homeHref: string;
  labels: {
    account: string;
    home: string;
    myListings: string;
    favorites: string;
    notifications: string;
    profile: string;
    signOut: string;
  };
};

/**
 * Signed-in account control in the desktop header. Every role (individual,
 * dealer, moderator, admin) gets the same menu, so Sign out is always one
 * click away — not only on the /dashboard page.
 */
export function AccountMenu({
  name,
  email,
  homeHref,
  labels,
}: AccountMenuProps) {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`${labels.account}: ${name}`}
        className="hidden h-9 max-w-48 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted aria-expanded:bg-muted sm:inline-flex"
      >
        <UserRound
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
        {/* Six category links leave no room for the name below 1536px. */}
        <span className="truncate xl:max-2xl:hidden">{name}</span>
        <ChevronDown
          className="size-3.5 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-2 py-2">
            <span className="block truncate text-sm font-semibold text-foreground">
              {name}
            </span>
            {email && (
              <span className="block truncate text-xs font-normal" dir="ltr">
                {email}
              </span>
            )}
          </DropdownMenuLabel>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-9" render={<Link href={homeHref} />}>
          <LayoutDashboard aria-hidden />
          {labels.home}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-9"
          render={<Link href="/dashboard/listings" />}
        >
          <LayoutList aria-hidden />
          {labels.myListings}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-9"
          render={<Link href="/dashboard/favorites" />}
        >
          <Heart aria-hidden />
          {labels.favorites}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-9"
          render={<Link href="/dashboard/notifications" />}
        >
          <Bell aria-hidden />
          {labels.notifications}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-9"
          render={<Link href="/dashboard/profile" />}
        >
          <UserRound className="size-4" aria-hidden />
          {labels.profile}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          className="min-h-9"
          disabled={signingOut}
          closeOnClick={false}
          onClick={() => void signOut()}
        >
          {signingOut ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <LogOut aria-hidden />
          )}
          {labels.signOut}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

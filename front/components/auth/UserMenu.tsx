"use client";

import { useState } from "react";
import Link from "next/link";
import { User } from "lucide-react";
import type { AccountProfileContract } from "@shared/contract";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import SafeImage from "@/components/SafeImage";
import SignoutButton from "@/components/auth/Signout";
import { cn } from "@/lib/utils";

/** "Ada Lovelace", or the sign-in email for accounts with no name yet. */
function displayNameOf(profile: AccountProfileContract): string {
  return (
    [profile.firstName, profile.lastName].filter(Boolean).join(" ") ||
    profile.email
  );
}

/**
 * The circular photo (or the neutral icon when the shopper has no avatar).
 *
 * The stored `avatarUrl` is rendered through SafeImage — the same scheme-checked
 * path ProfileCard uses — because the value is user-supplied data that may also
 * be a `data:image/...` URL produced by the profile photo picker.
 */
function AccountAvatar({
  profile,
  className,
}: {
  profile: AccountProfileContract;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/15 text-white",
        className,
      )}
    >
      {profile.avatarUrl ? (
        <SafeImage
          src={profile.avatarUrl}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : (
        <User aria-hidden="true" className="size-5" />
      )}
    </span>
  );
}

/**
 * Header account menu for a signed-in shopper: the avatar is the popover
 * trigger, and the popover holds the profile link plus the sign-out action that
 * used to sit bare in the header.
 *
 * The identity is resolved by the root layout from the server session and passed
 * in, so the avatar is present in the first paint (no client fetch, no flash)
 * and is refreshed with the rest of the layout after a profile save.
 */
export default function UserMenu({
  profile,
}: {
  profile: AccountProfileContract;
}) {
  const [open, setOpen] = useState(false);
  const displayName = displayNameOf(profile);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            // The header is always dark, so keep the open state on the same
            // translucent-white treatment as the avatar well instead of the
            // ghost variant's light `bg-muted`.
            className="size-9 shrink-0 overflow-hidden rounded-full p-0 ring-1 ring-white/25 hover:ring-white/50 aria-expanded:bg-white/15 aria-expanded:text-white"
            aria-label={`Account menu for ${displayName}`}
          >
            <AccountAvatar profile={profile} className="size-full" />
          </Button>
        }
      />

      <PopoverContent align="end" className="w-64 gap-0 p-0">
        <div className="flex items-center gap-3 border-b px-3 py-2.5">
          <AccountAvatar
            profile={profile}
            className="size-9 bg-muted text-muted-foreground"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{displayName}</p>
            <p className="truncate text-xs text-muted-foreground">
              {profile.email}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-1 p-1.5">
          {/* Profile is a page, so close the popover on the way out — otherwise
              it stays open over the page we navigate to. */}
          <Button
            variant="ghost"
            className="w-full justify-start"
            nativeButton={false}
            render={<Link href="/profile" onClick={() => setOpen(false)} />}
          >
            <User aria-hidden="true" />
            Profile
          </Button>

          <SignoutButton
            variant="ghost"
            className="w-full justify-start font-medium"
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}

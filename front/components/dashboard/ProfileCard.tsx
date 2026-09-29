import Link from "next/link";
import { User, Calendar, Shield } from "lucide-react";
import type { AccountProfileContract } from "@shared/contract";
import SafeImage from "@/components/SafeImage";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";

interface ProfileCardProps {
  profile: AccountProfileContract;
}

export function ProfileCard({ profile }: ProfileCardProps) {
  const displayName =
    [profile.firstName, profile.lastName].filter(Boolean).join(" ") ||
    "Valued Shopper";

  const memberSinceFormatted = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(profile.memberSince));

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center gap-3">
          {profile.avatarUrl ? (
            <div className="size-10 shrink-0 overflow-hidden rounded-full bg-primary/10">
              <SafeImage
                src={profile.avatarUrl}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <User className="size-5" />
            </div>
          )}
          <div className="min-w-0">
            <CardTitle className="truncate">{displayName}</CardTitle>
            <CardDescription className="truncate">{profile.email}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Calendar className="size-4 shrink-0" />
          <span>Member since {memberSinceFormatted}</span>
        </div>

        {profile.roles.length > 0 && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Shield className="size-4 shrink-0" />
            <div className="flex flex-wrap gap-1.5">
              {profile.roles.map((role) => (
                <span
                  key={role}
                  className="inline-flex items-center rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
                >
                  {role}
                </span>
              ))}
            </div>
          </div>
        )}

        <Link
          href="/profile"
          className="inline-flex items-center gap-1.5 pt-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Edit profile
        </Link>
      </CardContent>
    </Card>
  );
}

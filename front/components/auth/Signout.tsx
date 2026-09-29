"use client";

import { useRouter } from "next/navigation";
import type { VariantProps } from "class-variance-authority";
import { Button, buttonVariants } from "@/components/ui/button";
import { signout } from "@/data/signout";
import { useClearSessionCache } from "@/hooks/useClearSessionCache";
import { cn } from "@/lib/utils";

type SignoutButtonProps = {
  variant?: VariantProps<typeof buttonVariants>["variant"];
  size?: VariantProps<typeof buttonVariants>["size"];
  className?: string;
};

/**
 * Ends the session. Rendered standalone when the header has no profile to show,
 * and as a full-width row inside the header account menu (`UserMenu`) — hence
 * the pass-through styling props; the defaults are unchanged.
 */
export default function SignoutButton({
  variant = "outline",
  size = "default",
  className,
}: SignoutButtonProps = {}) {
  const router = useRouter();
  const clearSessionCache = useClearSessionCache();

  const handleSignout = async () => {
    const result = await signout();

    if (result.ok) {
      // The session is over, so every cached entry now belongs to an account
      // nobody is signed into. Drop them before the refresh renders the
      // signed-out header, otherwise the next account to sign in inherits them.
      clearSessionCache();
      router.refresh();
    }
  };

  return (
    <Button
      variant={variant}
      size={size}
      className={cn("text-chart-3", className)}
      onClick={handleSignout}
    >
      Sign Out
    </Button>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { signout } from "@/data/signout";
import { useClearSessionCache } from "@/hooks/useClearSessionCache";

export default function SignoutButton() {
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
    <Button variant="outline" className="text-chart-3" onClick={handleSignout}>
      Sign Out
    </Button>
  );
}

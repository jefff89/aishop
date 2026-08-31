"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { signout } from "@/data/signout";

export default function SignoutButton() {
  const router = useRouter();

  const handleSignout = async () => {
    const result = await signout();

    if (result.ok) {
      router.refresh();
    }
  };

  return (
    <Button variant="outline" className="text-chart-3" onClick={handleSignout}>
      Sign Out
    </Button>
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import authenticated from "@/components/auth/authenticated";
import SignUpForm from "@/components/auth/Signup";

export const metadata: Metadata = {
  title: "Create your account",
  description:
    "Create a ShopAi account to keep your cart, delivery addresses, and order history in one place.",
};

/**
 * /signup — public route (see `unauthenticatedRoutes`), so the proxy lets
 * anonymous visitors through. Signed-in shoppers have nothing to do here, so
 * they are sent home; the same redirect is what moves a freshly signed-up
 * shopper off this page when `SignUpForm` refreshes the server tree.
 */
export default async function SignupPage() {
  if (await authenticated()) {
    redirect("/");
  }

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-md flex-col justify-center px-4 py-12">
      <div className="mb-6">
        <h1 className="text-3xl font-bold tracking-tight text-foreground">
          Sign up
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          It only takes an email and a password.
        </p>
      </div>

      <SignUpForm />
    </main>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";

import { signup } from "@/data/signup";
import { SignUpFormValues, signUpSchema } from "@/schema/schema";
import { useClearSessionCache } from "@/hooks/useClearSessionCache";

/**
 * /signup form — the full-page sibling of the header's sign-in popover.
 *
 * Same shape as `SignInPopover`: react-hook-form + zod on the client, with a
 * Zod-validated Server Action (`@/data/signup`) doing the mutation. That action
 * also signs the new account in, so on success there is nothing left to do but
 * drop the shopper onto the storefront.
 */
export default function SignUpForm() {
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const clearSessionCache = useClearSessionCache();

  const form = useForm<SignUpFormValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      email: "",
      password: "",
      confirmPassword: "",
    },
  });

  const { isSubmitting } = form.formState;

  const onSubmit = async (values: SignUpFormValues) => {
    setError(null);

    const res = await signup(values);

    if (!res.ok) {
      // Surface failures (email taken, throttling) instead of throwing into
      // RHF's handler, which renders nothing.
      setError(
        res.status === 400
          ? "That email is already registered. Try signing in instead."
          : res.status === 429
            ? "Too many attempts. Please wait a minute and try again."
            : "Sign up failed. Please try again.",
      );
      return;
    }

    if (!res.signedIn) {
      // The account exists but the follow-up sign-in was refused (e.g. the
      // sign-in throttle), so keep the shopper here with a way forward.
      setError("Your account was created. Please sign in to continue.");
      return;
    }

    // Account creation also establishes a session, so cached entries fetched
    // before it (as the anonymous visitor) must not outlive the transition.
    clearSessionCache();

    // The session cookie is on the browser now, so re-render the server tree
    // and land on the storefront. (`/signup` itself also redirects signed-in
    // visitors home, so a refresh alone would get them there.)
    router.replace("/");
    router.refresh();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create your account</CardTitle>
        <CardDescription>
          Save your cart, delivery addresses, and order history across visits.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <Form {...form}>
          <form
            // Let zod own validation, so the browser's native bubbles don't
            // pre-empt our inline field messages.
            noValidate
            onSubmit={form.handleSubmit(onSubmit)}
            className="space-y-4"
          >
            <FormField
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      autoComplete="new-password"
                      placeholder="Password"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription>
                    At least 8 characters.
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              name="confirmPassword"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Confirm password</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      autoComplete="new-password"
                      placeholder="Confirm password"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {error && (
              <p className="text-sm font-medium text-destructive">{error}</p>
            )}

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2 data-icon="inline-start" className="animate-spin" />
              )}
              Create account
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Already have an account? Use the Sign In button in the header.
            </p>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}

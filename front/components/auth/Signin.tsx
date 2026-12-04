import { useState } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useClearSessionCache } from "@/hooks/useClearSessionCache";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";

import { signin } from "@/data/signin";
import { SignInFormValues, signInSchema } from "@/schema/schema";

export default function SignInPopover() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const clearSessionCache = useClearSessionCache();

  const form = useForm<SignInFormValues>({
    resolver: zodResolver(signInSchema),
    // defaultValues: {
    //   email: "jeff1@test1.com",
    //   password: "test1",
    // },
  });

  const onSubmit = async (values: SignInFormValues) => {
    setError(null);
    const res = await signin({
      email: values.email,
      password: values.password,
    });
    if (res.ok) {
      setOpen(false);
      // Whatever is cached was fetched with the previous user's cookie (or with
      // nobody's). Drop it BEFORE the refresh mounts the signed-in components,
      // so the cart badge/page fetch for this account rather than reusing the
      // last one's data.
      clearSessionCache();
      router.refresh();
    } else {
      // Surface failures (bad credentials, forbidden origin) to the user
      // instead of throwing into RHF's handler, which renders nothing.
      // Backend returns 400 ("bad password") / 401 for invalid credentials.
      setError(
        res.status === 400 || res.status === 401
          ? "Invalid email or password."
          : "Sign in failed. Please try again.",
      );
    }
  };

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setError(null);
      }}
    >
      <PopoverTrigger
        render={
          <Button className="rounded-full bg-white font-medium text-gray-900 hover:bg-zinc-100">
            Sign In
          </Button>
        }
      />

      <PopoverContent className="w-80 p-4">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input placeholder="Email" type="email" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input placeholder="Password" type="password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {error && (
              <p className="text-sm font-medium text-destructive">{error}</p>
            )}

            <Button type="submit" className="w-full">
              Sign In
            </Button>

            {/* Sign-up lives on its own page, so close the popover on the way
                out — otherwise it stays open over the page we navigate to. */}
            <p className="text-center text-sm text-muted-foreground">
              Don&apos;t have an account?{" "}
              <Link
                href="/signup"
                className="font-medium text-primary underline-offset-4 hover:underline"
                onClick={() => setOpen(false)}
              >
                Sign up
              </Link>
            </p>
          </form>
        </Form>
      </PopoverContent>
    </Popover>
  );
}

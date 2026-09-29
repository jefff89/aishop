"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Calendar, Camera, Loader2, Save, Shield, User, X } from "lucide-react";
import type { AccountProfileContract } from "@shared/contract";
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
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import SafeImage from "@/components/SafeImage";
import { updateProfile } from "@/data/profile/profile";
import {
  updateProfileSchema,
  type UpdateProfileFormValues,
} from "@/schema/schema";

// Longest edge of an uploaded photo after downscaling. 512px is plenty for the
// ~64px avatar slots and keeps the encoded webp comfortably under the
// 1,000,000-char cap shared by the zod schema and the backend's UpdateUserDto.
const MAX_AVATAR_EDGE = 512;
const MAX_AVATAR_CHARS = 1_000_000;

/**
 * Downscale a picked file to a webp data URL entirely on the client — no
 * upload endpoint exists in this stack, and storing the (small) data URL in the
 * nullable `avatarUrl` column keeps rendering same-origin for SafeImage.
 * Throws a user-readable message on any failure.
 */
async function fileToAvatarUrl(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file (PNG, JPEG, WebP or GIF).");
  }
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) {
    throw new Error("Could not read that image. Please try another file.");
  }
  try {
    const scale = Math.min(
      1,
      MAX_AVATAR_EDGE / Math.max(bitmap.width, bitmap.height),
    );
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Image processing is not supported in this browser.");
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/webp", 0.85);
    if (dataUrl.length > MAX_AVATAR_CHARS) {
      throw new Error(
        "That image is still too large after resizing. Please pick a smaller photo.",
      );
    }
    return dataUrl;
  } finally {
    bitmap.close();
  }
}

interface ProfileDetailsFormProps {
  profile: AccountProfileContract;
}

/**
 * Editable personal details: avatar, first/last name and sign-in email.
 *
 * Same pattern as SignInPopover: react-hook-form + zod on the client with the
 * `updateProfile` Server Action re-validating at the boundary. On success the
 * form is reset to the saved values and `router.refresh()` re-renders the
 * server components (header, dashboard) with the new profile.
 */
export function ProfileDetailsForm({ profile }: ProfileDetailsFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const form = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      firstName: profile.firstName ?? "",
      lastName: profile.lastName ?? "",
      email: profile.email,
      avatarUrl: profile.avatarUrl ?? null,
    },
  });

  // Live avatar preview: the file picker writes into the form value, so the
  // image participates in dirty-tracking and round-trips through the action.
  const avatarUrl = form.watch("avatarUrl");

  const memberSinceFormatted = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(new Date(profile.memberSince));

  const handlePickImage = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Reset so choosing the same file again still fires onChange.
    event.target.value = "";
    if (!file) return;
    setAvatarError(null);
    try {
      form.setValue("avatarUrl", await fileToAvatarUrl(file), {
        shouldDirty: true,
        shouldValidate: true,
      });
    } catch (error) {
      setAvatarError(
        error instanceof Error ? error.message : "Could not read that image.",
      );
    }
  };

  const clearAvatar = () => {
    setAvatarError(null);
    form.setValue("avatarUrl", null, { shouldDirty: true });
  };

  const onSubmit = async (values: UpdateProfileFormValues) => {
    setFormError(null);
    setSaved(false);
    setSaving(true);
    const res = await updateProfile(values);
    setSaving(false);
    if (res.ok) {
      // Reset to the persisted values (normalization happens server-side), then
      // refresh so every server-rendered surface picks up the new profile.
      form.reset(values);
      setSaved(true);
      router.refresh();
    } else {
      // Surface failures (409 email taken, 401 session expired, ...) instead of
      // throwing into RHF's handler, which renders nothing.
      setFormError(res.error);
    }
  };

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <User className="size-5" />
          </div>
          <div className="min-w-0">
            <CardTitle>Personal details</CardTitle>
            <CardDescription>
              Your photo, name and sign-in email.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            {/* Avatar picker */}
            <div className="flex items-center gap-4">
              <div className="size-16 shrink-0 overflow-hidden rounded-full bg-zinc-100">
                <SafeImage
                  src={avatarUrl}
                  alt="Profile photo"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="sr-only"
                  aria-label="Choose profile photo"
                  onChange={handlePickImage}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Camera /> Upload photo
                </Button>
                {avatarUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={clearAvatar}
                  >
                    <X /> Remove
                  </Button>
                )}
              </div>
            </div>
            {avatarError && (
              <p className="text-sm font-medium text-destructive">
                {avatarError}
              </p>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>First name</FormLabel>
                    <FormControl>
                      <Input autoComplete="given-name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                name="lastName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Last name</FormLabel>
                    <FormControl>
                      <Input autoComplete="family-name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="sm:col-span-2">
                <FormField
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input type="email" autoComplete="email" {...field} />
                      </FormControl>
                      <FormMessage />
                      <p className="text-xs text-muted-foreground">
                        You sign in with this address.
                      </p>
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {formError && (
              <p className="text-sm font-medium text-destructive">{formError}</p>
            )}
            {saved && !form.formState.isDirty && (
              <p className="text-sm text-muted-foreground">Profile saved.</p>
            )}

            <div className="flex items-center justify-end gap-2">
              <Button type="submit" disabled={saving || !form.formState.isDirty}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />}
                Save changes
              </Button>
            </div>
          </form>
        </Form>

        {/* Read-only account facts — the same data the dashboard shows. */}
        <div className="mt-5 space-y-2 border-t pt-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <Calendar className="size-4 shrink-0" />
            <span>Member since {memberSinceFormatted}</span>
          </div>
          {profile.roles.length > 0 && (
            <div className="flex items-center gap-2">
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
        </div>
      </CardContent>
    </Card>
  );
}




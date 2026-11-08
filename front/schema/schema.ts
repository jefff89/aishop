import { z } from "zod";

export const signInSchema = z.object({
  email: z.email({ message: "Invalid email address" }),
  password: z
    .string()
    .min(4, { message: "Password must be at least 4 characters" }),
});
export type SignInFormValues = z.infer<typeof signInSchema>;

// Sign-up carries the real password policy. Sign-in keeps its laxer floor on
// purpose: it has to accept whatever an existing account was created with and
// let the server decide, rather than reject a valid password client-side.
export const signUpSchema = z
  .object({
    email: z.email({ message: "Invalid email address" }),
    password: z
      .string()
      .min(8, { message: "Password must be at least 8 characters" }),
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type SignUpFormValues = z.infer<typeof signUpSchema>;

// Matches the backend's UpdateUserDto @MaxLength so the form and the API
// boundary reject the exact same payloads.
const AVATAR_MAX_CHARS = 1_000_000;

/**
 * Profile page — personal details + avatar.
 *
 * Names are trimmed; blank means "clear the field" (the server action maps ""
 * to null so the nullable column stores NULL, not an empty string). avatarUrl
 * is either the stored https / data:image URL or null once removed; the file
 * picker downscales to a ~512px webp, which keeps real photos far under the cap.
 */
export const updateProfileSchema = z.object({
  firstName: z
    .string()
    .trim()
    .max(100, { message: "First name must be at most 100 characters" }),
  lastName: z
    .string()
    .trim()
    .max(100, { message: "Last name must be at most 100 characters" }),
  email: z.email({ message: "Invalid email address" }),
  avatarUrl: z
    .string()
    .max(AVATAR_MAX_CHARS, {
      message: "Image is too large — please pick a smaller photo.",
    })
    .nullable()
    .refine(
      (value) =>
        value === null ||
        value.startsWith("https://") ||
        value.startsWith("data:image/"),
      { message: "Image must be an https URL or an uploaded photo." },
    ),
});

export type UpdateProfileFormValues = z.infer<typeof updateProfileSchema>;

/**
 * One saved address. Required fields mirror the Address entity's NOT NULL
 * columns and length limits; phone/apartment are optional (blank clears them).
 * isDefault is the per-user single slot the backend enforces.
 */
export const addressFormSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, { message: "First name is required" })
    .max(100, { message: "First name must be at most 100 characters" }),
  lastName: z
    .string()
    .trim()
    .min(1, { message: "Last name is required" })
    .max(100, { message: "Last name must be at most 100 characters" }),
  phone: z
    .string()
    .trim()
    .max(20, { message: "Phone must be at most 20 characters" }),
  street: z
    .string()
    .trim()
    .min(1, { message: "Street is required" })
    .max(255, { message: "Street must be at most 255 characters" }),
  apartment: z
    .string()
    .trim()
    .max(100, { message: "Apartment must be at most 100 characters" }),
  city: z
    .string()
    .trim()
    .min(1, { message: "City is required" })
    .max(100, { message: "City must be at most 100 characters" }),
  state: z
    .string()
    .trim()
    .min(1, { message: "State is required" })
    .max(50, { message: "State must be at most 50 characters" }),
  postalCode: z
    .string()
    .trim()
    .min(1, { message: "Postal code is required" })
    .max(20, { message: "Postal code must be at most 20 characters" }),
  country: z
    .string()
    .trim()
    .min(1, { message: "Country is required" })
    .max(100, { message: "Country must be at most 100 characters" }),
  isDefault: z.boolean(),
});


export type AddressFormValues = z.infer<typeof addressFormSchema>;

export const productFormSchema = z.object({
  name: z.string().trim().min(1, { message: "Name is required" }),
  slug: z.string().trim().min(1, { message: "Slug is required" }),
  description: z.string().trim(),
  basePrice: z
    .string()
    .trim()
    .refine((v) => v === "" || (Number.isFinite(Number(v)) && Number(v) >= 0), {
      message: "Base price must be a non-negative number",
    }),
  isActive: z.boolean(),
  categoryId: z.string().uuid({ message: "Category is required" }),
  primaryImageUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || /^https?:\/\//.test(v), {
      message: "Image URL must be an http(s) URL",
    }),
  tagIds: z.string().trim(),
  attributesText: z.string().trim(),
});

export type ProductFormValues = z.infer<typeof productFormSchema>;

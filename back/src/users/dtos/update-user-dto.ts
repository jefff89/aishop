import { IsEmail, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

// Avatar accepts only an https URL or a base64 data URL of a raster image.
// SafeImage on the frontend enforces the same schemes at render time; this
// keeps javascript:/blob:/file: and friends out of the database too.
const AVATAR_URL_PATTERN = /^(https:\/\/\S+|data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+)$/;

// Mirrors the User entity's varchar lengths and the profile page's zod rules,
// so the API boundary rejects an over-long name even for direct callers.
export class UpdateUserDto {
  @IsEmail()
  @IsOptional()
  email: string | undefined;

  @IsString()
  @IsOptional()
  password: string | undefined;

  // null clears the name (the profile form sends null for a blank field).
  @IsString()
  @IsOptional()
  @MaxLength(100)
  firstName: string | null | undefined;

  @IsString()
  @IsOptional()
  @MaxLength(100)
  lastName: string | null | undefined;

  // null removes the avatar; capped so a huge data URL cannot bloat the row.
  @IsString()
  @IsOptional()
  @MaxLength(1_000_000)
  @Matches(AVATAR_URL_PATTERN, {
    message: 'avatarUrl must be an https URL or a data:image/... URL',
  })
  avatarUrl: string | null | undefined;
}

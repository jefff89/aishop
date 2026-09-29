import { Expose } from 'class-transformer';

// Field-by-field allowlist for every /auth response: `password`, roles and the
// timestamps stay unexposed no matter what the controller returns.
export class UserDto {
  @Expose()
  id!: string;

  @Expose()
  email!: string;

  @Expose()
  firstName!: string | null;

  @Expose()
  lastName!: string | null;

  @Expose()
  avatarUrl!: string | null;
}

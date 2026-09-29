import {
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

/**
 * Body for POST /addresses — save a new address for the signed-in shopper.
 *
 * Lengths mirror the Address entity's varchar columns exactly, so a row that
 * passes validation always fits the schema (and vice versa). The owner is NOT
 * part of the body: the service takes it from the JWT (`request.user`), so a
 * caller can never create an address for someone else (Security: IDOR).
 */
export class CreateAddressDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  firstName!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  street!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  apartment?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  city!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  state!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  postalCode!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  country!: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

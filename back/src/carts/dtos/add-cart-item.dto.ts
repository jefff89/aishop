import { IsInt, IsOptional, IsUUID, Min } from 'class-validator';

/**
 * Body for POST /carts/items — add (or bump) one line in the caller's cart.
 *
 * `variantId` is optional: a product with no variants is added by productId
 * alone. `quantity` is a whole number >= 1; the service merges an existing
 * (productId, variantId) line by incrementing rather than inserting a dupe.
 */
export class AddCartItemDto {
  @IsUUID('4')
  productId!: string;

  @IsOptional()
  @IsUUID('4')
  variantId?: string;

  @IsInt()
  @Min(1)
  quantity!: number;
}

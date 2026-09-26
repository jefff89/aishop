import { IsInt, Min } from 'class-validator';

/**
 * Body for PATCH /carts/items/:itemId — set an absolute quantity.
 *
 * A whole number >= 1 (the entity has a CHECK quantity > 0). Removing a line is
 * DELETE /carts/items/:itemId, not a zero quantity.
 */
export class UpdateCartItemDto {
  @IsInt()
  @Min(1)
  quantity!: number;
}

import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Cart } from './carts.entity';
import { CartItem } from './cart-item.entity';
import { Product } from 'src/products/product.entity';
import { ProductVariant } from 'src/product_variants/product-variant.entity';
import {
  CartSchema,
  emptyCart,
  type CartContract,
  type CartItemContract,
} from '@shared/contract';
import { AddCartItemDto } from './dtos/add-cart-item.dto';

// Decimal columns come back as STRINGS from the pg driver; money is exposed to
// the contract as plain numbers already rounded at the boundary so the UI only
// has to format them.
const round2 = (n: number): number => Math.round(n * 100) / 100;
const toNumber = (value: number | string | null | undefined): number =>
  value == null ? 0 : Number(value);

@Injectable()
export class CartsService {
  constructor(
    @InjectRepository(Cart) private cartRepo: Repository<Cart>,
    @InjectRepository(CartItem) private cartItemRepo: Repository<CartItem>,
    @InjectRepository(Product) private productRepo: Repository<Product>,
    @InjectRepository(ProductVariant)
    private variantRepo: Repository<ProductVariant>,
  ) {}

  /**
   * Public read for the signed-in owner. Returns an empty (id-less) cart when
   * the user has never added anything, so a GET never creates a row.
   */
  async getCart(userId: string): Promise<CartContract> {
    const cart = await this.findCart(userId);
    if (!cart) {
      return emptyCart();
    }
    return this.toContract(cart);
  }

  /**
   * Add (or bump) a line. An existing (productId, variantId) line is merged by
   * incrementing its quantity — the unique index makes a second insert a
   * constraint violation, so the merge is also the only correct behavior.
   */
  async addItem(userId: string, dto: AddCartItemDto): Promise<CartContract> {
    const product = await this.productRepo.findOneBy({
      id: dto.productId,
      isActive: true,
    });
    if (!product) {
      throw new NotFoundException('product not found');
    }

    let variant: ProductVariant | null = null;
    if (dto.variantId) {
      variant = await this.variantRepo.findOne({
        where: { id: dto.variantId, isActive: true },
        relations: { product: true },
      });
      // Reject a variant that does not exist OR does not belong to this product
      // (prevents attaching an unrelated/cheaper variant's price to a product).
      if (!variant || variant.product?.id !== product.id) {
        throw new NotFoundException('variant not found for product');
      }
    }

    const unitPrice = await this.resolveUnitPrice(product, variant);

    const cart = await this.getOrCreateCart(userId);

    const existing = await this.cartItemRepo.findOneBy({
      cartId: cart.id,
      productId: product.id,
      variantId: variant ? variant.id : IsNull(),
    });

    if (existing) {
      existing.quantity += dto.quantity;
      await this.cartItemRepo.save(existing);
    } else {
      await this.cartItemRepo.save(
        this.cartItemRepo.create({
          cartId: cart.id,
          productId: product.id,
          variantId: variant ? variant.id : null,
          quantity: dto.quantity,
          unitPrice,
          discountPrice: null,
        }),
      );
    }

    return this.getCart(userId);
  }

  /** Set an absolute quantity for a line the caller owns. */
  async updateItemQuantity(
    userId: string,
    itemId: string,
    quantity: number,
  ): Promise<CartContract> {
    const item = await this.findOwnedItem(userId, itemId);
    item.quantity = quantity;
    await this.cartItemRepo.save(item);
    return this.getCart(userId);
  }

  /** Delete a single line the caller owns. */
  async removeItem(userId: string, itemId: string): Promise<CartContract> {
    const item = await this.findOwnedItem(userId, itemId);
    await this.cartItemRepo.remove(item);
    return this.getCart(userId);
  }

  /** Empty the caller's cart. A no-op (still returns the empty cart) if none. */
  async clearCart(userId: string): Promise<CartContract> {
    const cart = await this.findCart(userId);
    if (!cart) {
      return emptyCart();
    }
    await this.cartItemRepo.delete({ cartId: cart.id });
    return this.getCart(userId);
  }

  // --- internals ---------------------------------------------------------

  private async findCart(userId: string): Promise<Cart | null> {
    return this.cartRepo.findOne({
      where: { userId },
      relations: { items: { product: true, variant: true } },
    });
  }

  private async getOrCreateCart(userId: string): Promise<Cart> {
    const cart = await this.findCart(userId);
    if (cart) {
      return cart;
    }
    return this.cartRepo.save(this.cartRepo.create({ userId }));
  }

  private async findOwnedItem(
    userId: string,
    itemId: string,
  ): Promise<CartItem> {
    const cart = await this.findCart(userId);
    if (!cart) {
      throw new NotFoundException('cart item not found');
    }
    const item = await this.cartItemRepo.findOneBy({
      id: itemId,
      cartId: cart.id,
    });
    if (!item) {
      // 404 rather than 403 so a foreign item id is not confirmed to exist.
      throw new NotFoundException('cart item not found');
    }
    return item;
  }

  /**
   * Unit price snapshot: the chosen variant's price, else the product's
   * basePrice, else the minimum active variant price ("from" price). A product
   * with neither is not purchasable.
   */
  private async resolveUnitPrice(
    product: Product,
    variant: ProductVariant | null,
  ): Promise<number> {
    if (variant) {
      return round2(toNumber(variant.price));
    }
    if (product.basePrice != null) {
      return round2(toNumber(product.basePrice));
    }
    // No explicit variant chosen and no basePrice: fall back to the minimum
    // active variant price (the "from" price). Filter through the relation
    // property (`product.id`), never a raw FK column name.
    const variants = await this.variantRepo.find({
      where: { product: { id: product.id }, isActive: true },
      select: { price: true },
    });

    if (variants.length === 0) {
      throw new BadRequestException('product has no purchasable price');
    }

    return round2(
      Math.min(...variants.map((candidate) => toNumber(candidate.price))),
    );
  }

  // Field-by-field projection to the frozen contract: never spread the entity
  // (would leak createdAt/cartId/internal columns), and convert decimal STRINGS
  // to numbers before .parse() (the decimal-as-string landmine).
  private toContract(cart: Cart): CartContract {
    const items: CartItemContract[] = (cart.items ?? []).map((item) => {
      const unitPrice = round2(toNumber(item.unitPrice));
      const discountPrice =
        item.discountPrice == null
          ? null
          : round2(toNumber(item.discountPrice));
      const effective = discountPrice ?? unitPrice;
      return {
        id: item.id,
        productId: item.productId,
        variantId: item.variantId ?? null,
        name: item.product?.name ?? '',
        slug: item.product?.slug ?? '',
        imageUrl: item.product?.primaryImageUrl ?? null,
        unitPrice,
        discountPrice,
        quantity: item.quantity,
        lineTotal: round2(effective * item.quantity),
        stock: item.variant?.stock ?? item.product?.totalStock ?? null,
      };
    });

    const subtotal = round2(
      items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),
    );
    const total = round2(items.reduce((sum, item) => sum + item.lineTotal, 0));
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

    return CartSchema.parse({
      id: cart.id,
      items,
      itemCount,
      subtotal,
      total,
    });
  }
}

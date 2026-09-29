import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from 'src/users/user.entity';
import { Order } from 'src/orders/orders.entity';
import { Address } from 'src/addresses/addresses.entity';
import { CartsService } from 'src/carts/carts.service';
import {
  DashboardSummarySchema,
  ORDER_STATUSES,
  emptyCart,
  type AccountProfileContract,
  type AddressContract,
  type CartContract,
  type DashboardSummaryContract,
  type OrderStatus,
  type OrderSummaryContract,
} from '@shared/contract';

/**
 * How many orders the dashboard list shows. The dashboard is a glance, not the
 * full history — a dedicated paginated orders read is where that belongs.
 */
export const RECENT_ORDER_LIMIT = 5;

// Decimal columns come back as STRINGS from the pg driver; normalize them to
// rounded numbers at the boundary BEFORE the contract's plain z.number() sees
// them (same rule the cart/catalog projections follow).
const round2 = (n: number): number => Math.round(n * 100) / 100;
const toNumber = (value: number | string | null | undefined): number =>
  value == null ? 0 : Number(value);

// Date columns hydrate as Date instances; the contract carries ISO-8601 strings
// so neither toolchain's Date serializer can change the wire shape.
const toIso = (value: Date | string): string =>
  value instanceof Date ? value.toISOString() : new Date(value).toISOString();

const toNullableString = (value: string | null | undefined): string | null =>
  value ?? null;

const isOrderStatus = (value: string): value is OrderStatus =>
  (ORDER_STATUSES as readonly string[]).includes(value);

/**
 * The signed-in shopper's dashboard, assembled from the modules that own each
 * slice (account, cart, orders, addresses).
 *
 * Read-only: this service never creates a row — a shopper with no cart, no
 * addresses and no orders gets a fully populated "empty" dashboard rather than
 * side effects from a page view.
 *
 * Reuses `CartsService` for the cart slice so the dashboard can never disagree
 * with the cart page about money math (the cart projection is the one place
 * that decides `subtotal` / `total` / `itemCount`).
 */
@Injectable()
export class DashboardService {
  constructor(
    @InjectRepository(User) private userRepo: Repository<User>,
    @InjectRepository(Order) private orderRepo: Repository<Order>,
    @InjectRepository(Address) private addressRepo: Repository<Address>,
    private cartsService: CartsService,
  ) {}

  /**
   * Every slice is scoped to `userId` — the dashboard is never addressed by a
   * userId in the URL, so one user can never read another's account, cart,
   * orders or addresses (Security: IDOR).
   */
  async getSummary(userId: string): Promise<DashboardSummaryContract> {
    const [user, cart, orders, addresses] = await Promise.all([
      // `roles` is an eager ManyToMany on User, so it rides along for free.
      this.userRepo.findOne({ where: { id: userId } }),
      // Degrades on its own so one failing slice cannot blank the page.
      this.readCartSafely(userId),
      this.orderRepo.find({
        where: { userId },
        // lineItems exist only to compute `itemCount`; no line field is exposed
        // by this contract.
        relations: { lineItems: true },
        order: { createdAt: 'DESC' },
      }),
      this.addressRepo.find({
        // Filter through the relation property, never a raw FK column name.
        where: { user: { id: userId } },
        order: { isDefault: 'DESC', createdAt: 'DESC' },
      }),
    ]);

    if (!user) {
      // The JWT strategy re-loads the user and 401s a deleted account, so this
      // only fires when the row disappears mid-request.
      throw new NotFoundException('user not found');
    }

    // Cancelled orders still count as history, but never as spend.
    const billableOrders = orders.filter(
      (order) => order.status !== 'cancelled',
    );

    return DashboardSummarySchema.parse({
      profile: this.toProfile(user),
      cart,
      addresses: addresses.map((address) => this.toAddressContract(address)),
      orderCount: orders.length,
      lifetimeSpend: round2(
        billableOrders.reduce(
          (sum, order) => sum + toNumber(order.totalAmount),
          0,
        ),
      ),
      recentOrders: orders
        .slice(0, RECENT_ORDER_LIMIT)
        .map((order) => this.toOrderSummary(order)),
    });
  }

  /**
   * An aggregate read should render the rest of the dashboard even when one
   * slice misbehaves, so a cart projection error logs and falls back to the
   * empty cart instead of 500ing the whole page. The `/carts` route still
   * surfaces the real error.
   */
  private async readCartSafely(userId: string): Promise<CartContract> {
    try {
      return await this.cartsService.getCart(userId);
    } catch (error) {
      console.error('[dashboard] cart projection failed:', error);
      return emptyCart();
    }
  }

  // Field-by-field projection to the frozen contract: never spread the entity,
  // which would leak `password`, join rows and internal timestamps.
  private toProfile(user: User): AccountProfileContract {
    return {
      id: user.id,
      email: user.email,
      firstName: toNullableString(user.firstName),
      lastName: toNullableString(user.lastName),
      avatarUrl: toNullableString(user.avatarUrl),
      // Role NAMES only — ids and the join table stay server-side.
      roles: (user.roles ?? []).map((role) => role.name),
      memberSince: toIso(user.createdAt),
    };
  }

  private toOrderSummary(order: Order): OrderSummaryContract {
    return {
      id: order.id,
      status: this.toStatus(order.status),
      totalAmount: round2(toNumber(order.totalAmount)),
      itemCount: (order.lineItems ?? []).reduce(
        (sum, line) => sum + line.quantity,
        0,
      ),
      placedAt: toIso(order.createdAt),
      trackingNumber: toNullableString(order.trackingNumber),
    };
  }

  private toAddressContract(address: Address): AddressContract {
    return {
      id: address.id,
      firstName: address.firstName,
      lastName: address.lastName,
      phone: toNullableString(address.phone),
      street: address.street,
      apartment: toNullableString(address.apartment),
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
      // `isDefault` carries two stacked @Column decorators on the entity (the
      // enum one targets a commented-out `type` property), so the driver can
      // hand back a non-boolean default. Compare strictly so the wire is always
      // a real boolean.
      isDefault: address.isDefault === true,
    };
  }

  // `status` is a TS union on a varchar(20) with no DB-level CHECK: a row
  // written outside the union must not fail the whole dashboard, so an unknown
  // value is normalized at the boundary.
  private toStatus(status: string): OrderStatus {
    return isOrderStatus(status) ? status : 'pending';
  }
}

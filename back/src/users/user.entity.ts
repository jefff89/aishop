import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  AfterInsert,
  AfterUpdate,
  AfterRemove,
  OneToMany,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToMany,
  JoinTable,
} from 'typeorm';
import { Role } from 'src/roles/role.entity';
import type { Address } from 'src/addresses/addresses.entity';
import type { Cart } from 'src/carts/carts.entity';
import type { Order } from 'src/orders/orders.entity';
import type { Report } from 'src/reports/report.entity';

@Entity()
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  email!: string;

  @Column()
  password!: string;

  // Nullable columns hydrate as `null` (not `undefined`), so the types mirror
  // that — the profile contract's firstName/lastName/avatarUrl are all
  // `string | null`.
  // NOTE: an explicit `type` is REQUIRED once the TS type is a union: without
  // it TypeORM falls back to the reflected design:type, which is `Object` for
  // `string | null` and crashes metadata validation at boot
  // (DataTypeNotSupportedError). `varchar` with no length matches the existing
  // unbounded `character varying` columns, so synchronize issues no ALTER.
  @Column({ type: 'varchar', nullable: true })
  firstName?: string | null;

  @Column({ type: 'varchar', nullable: true })
  lastName?: string | null;

  // Profile image. `text` (not varchar) because the profile page stores a
  // downscaled data:image/* URL (a few tens of KB); null when unset.
  @Column({ type: 'text', nullable: true })
  avatarUrl?: string | null;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @OneToMany('Address', (address: Address) => address.user)
  addresses!: Address[];

  @OneToMany('Cart', (cart: Cart) => cart.user)
  carts!: Cart[];

  @OneToMany('Order', (order: Order) => order.user)
  orders!: Order[];

  @OneToMany('Report', (report: Report) => report.user)
  reports!: Report[];

  // ✅ FIX: wrap Role in forwardRef to break circular dependency
  @ManyToMany('Role', (role: Role) => role.users, {
    cascade: true,
    eager: true,
  })
  @JoinTable({
    name: 'user_roles',
    joinColumn: { name: 'userId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'roleId', referencedColumnName: 'id' },
  })
  roles!: Role[];

  @AfterInsert()
  logInsert() {
    // console.log('Inserted User with id', this.id);
  }

  @AfterUpdate()
  logUpdate() {
    // console.log('Updated User with id', this.id);
  }

  @AfterRemove()
  logRemove() {
    // console.log('Removed User with id', this.id);
  }
}

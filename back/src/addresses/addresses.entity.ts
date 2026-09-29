// address.entity.ts
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  ManyToOne,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';
import type { User } from '../users/user.entity';

@Entity()
export class Address {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @ManyToOne('User', (user: User) => user.addresses, {
    onDelete: 'CASCADE',
  })
  user!: User; // which user owns this address

  @Column({ length: 100 })
  firstName!: string;

  @Column({ length: 100 })
  lastName!: string;

  // Explicit `type: 'varchar'` for the same reason as User.firstName: the TS
  // types are unions (`string | null`), and reflection would yield Object.
  @Column({ type: 'varchar', length: 20, nullable: true })
  phone?: string | null;

  @Column({ length: 255 })
  street!: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  apartment?: string | null; // suite, unit, etc.

  @Column({ length: 100 })
  city!: string;

  @Column({ length: 50 })
  state!: string;

  @Column({ length: 20 })
  postalCode!: string;

  @Column({ length: 100 })
  country!: string;

  @Column({
    type: 'enum',
    enum: ['shipping', 'billing', 'both'],
    default: 'both',
  })
  // for postgress
  // @Column()
  // type!: string;
  @Column({ default: false })
  isDefault!: boolean;

  @Column({ type: 'json', nullable: true })
  metadata!: Record<string, any>; // delivery instructions, etc.

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}

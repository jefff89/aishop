import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AddressSchema, type AddressContract } from '@shared/contract';
import { Address } from './addresses.entity';
import { CreateAddressDto } from './dtos/create-address.dto';
import { UpdateAddressDto } from './dtos/update-address.dto';

/**
 * Saved-address CRUD for the signed-in shopper.
 *
 * Ownership rule (Security: IDOR): every read/write filters on
 * `user: { id: userId }`, and a miss throws 404 — never 403 — so an attacker
 * probing random ids can't distinguish "someone else's address" from "does not
 * exist" (the same convention as UsersController.assertCanAccess).
 *
 * Egress is the frozen `AddressContract`: field-by-field projection through
 * `AddressSchema.parse`, so the entity's `user` relation, `metadata` and
 * timestamps can never leak to the frontend.
 */
@Injectable()
export class AddressesService {
  constructor(
    @InjectRepository(Address) private repo: Repository<Address>,
  ) {}

  /** The caller's addresses, default first. */
  async listForUser(userId: string): Promise<AddressContract[]> {
    const addresses = await this.repo.find({
      where: { user: { id: userId } },
      order: { isDefault: 'DESC', createdAt: 'ASC' },
    });
    return addresses.map((address) => this.toContract(address));
  }

  async create(
    userId: string,
    dto: CreateAddressDto,
  ): Promise<AddressContract> {
    // "Default" is a per-user single slot: demote any current default before
    // the insert so two defaults can never coexist.
    if (dto.isDefault === true) {
      await this.clearDefault(userId);
    }
    // The owner comes from the JWT, never from the body.
    const address = this.repo.create({ ...dto, user: { id: userId } });
    const saved = await this.repo.save(address);
    return this.toContract(saved);
  }

  async update(
    id: string,
    userId: string,
    dto: UpdateAddressDto,
  ): Promise<AddressContract> {
    // Owner-scoped lookup: someone else's id lands in the same 404 as a
    // nonexistent one.
    const address = await this.repo.findOne({
      where: { id, user: { id: userId } },
    });
    if (!address) {
      throw new NotFoundException('address not found');
    }
    if (dto.isDefault === true) {
      await this.clearDefault(userId);
    }
    Object.assign(address, dto);
    const saved = await this.repo.save(address);
    return this.toContract(saved);
  }

  async remove(id: string, userId: string): Promise<void> {
    const address = await this.repo.findOne({
      where: { id, user: { id: userId } },
    });
    if (!address) {
      throw new NotFoundException('address not found');
    }
    await this.repo.remove(address);
  }

  /**
   * Demote every default address of this user. Two steps (find ids, then update
   * by id) instead of one relation-filtered UPDATE: `repo.update()` criteria
   * does not join relations, while `find()` does.
   */
  private async clearDefault(userId: string): Promise<void> {
    const defaults = await this.repo.find({
      where: { user: { id: userId }, isDefault: true },
    });
    if (defaults.length > 0) {
      await this.repo.update(
        defaults.map((address) => address.id),
        { isDefault: false },
      );
    }
  }

  // Field-by-field projection to the frozen contract (same rule as the
  // dashboard's toAddressContract): never spread the entity. `isDefault` is
  // compared strictly because the stacked @Column decorators on that property
  // can hand the driver a non-boolean value (see dashboard.service.ts).
  private toContract(address: Address): AddressContract {
    return AddressSchema.parse({
      id: address.id,
      firstName: address.firstName,
      lastName: address.lastName,
      phone: address.phone ?? null,
      street: address.street,
      apartment: address.apartment ?? null,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      country: address.country,
      isDefault: address.isDefault === true,
    });
  }
}


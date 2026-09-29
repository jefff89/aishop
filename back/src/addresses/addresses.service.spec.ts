import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { AddressesService } from './addresses.service';
import { Address } from './addresses.entity';

describe('AddressesService', () => {
  let service: AddressesService;
  const addressRepo = {
    find: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AddressesService,
        { provide: getRepositoryToken(Address), useValue: addressRepo },
      ],
    }).compile();

    service = module.get<AddressesService>(AddressesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('projects rows through the frozen AddressContract (no entity leak)', async () => {
    addressRepo.find.mockResolvedValue([
      {
        id: 'a1',
        firstName: 'Ada',
        lastName: 'Lovelace',
        phone: null,
        street: '1 Analytical Way',
        apartment: null,
        city: 'London',
        state: 'ENG',
        postalCode: 'N1',
        country: 'UK',
        isDefault: true,
        // Must never reach the wire:
        passwordHashLookalike: 'x',
        user: { id: 'u1' },
        metadata: { note: 'internal' },
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);

    const list = await service.listForUser('u1');

    expect(addressRepo.find).toHaveBeenCalledWith({
      where: { user: { id: 'u1' } },
      order: { isDefault: 'DESC', createdAt: 'ASC' },
    });
    expect(list).toEqual([
      {
        id: 'a1',
        firstName: 'Ada',
        lastName: 'Lovelace',
        phone: null,
        street: '1 Analytical Way',
        apartment: null,
        city: 'London',
        state: 'ENG',
        postalCode: 'N1',
        country: 'UK',
        isDefault: true,
      },
    ]);
  });

  it('update 404s when the address is not owned by the caller (IDOR)', async () => {
    addressRepo.findOne.mockResolvedValue(null);

    await expect(
      service.update('someone-elses-id', 'u1', { city: 'Paris' }),
    ).rejects.toThrow(NotFoundException);
    expect(addressRepo.findOne).toHaveBeenCalledWith({
      where: { id: 'someone-elses-id', user: { id: 'u1' } },
    });
    expect(addressRepo.save).not.toHaveBeenCalled();
  });

  it('create scopes ownership to the JWT user and demotes old defaults', async () => {
    addressRepo.find.mockResolvedValue([{ id: 'old-default' }]);
    addressRepo.create.mockImplementation((input: unknown) => input);
    addressRepo.save.mockImplementation((entity: Record<string, unknown>) => ({
      ...entity,
      id: 'new-id',
    }));

    const created = await service.create('u1', {
      firstName: 'Ada',
      lastName: 'Lovelace',
      street: '1 Analytical Way',
      city: 'London',
      state: 'ENG',
      postalCode: 'N1',
      country: 'UK',
      isDefault: true,
    });

    expect(addressRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ user: { id: 'u1' } }),
    );
    // Single-default slot: the previous default is demoted before the insert.
    expect(addressRepo.update).toHaveBeenCalledWith(['old-default'], {
      isDefault: false,
    });
    expect(created.id).toBe('new-id');
    expect(created.isDefault).toBe(true);
  });
});

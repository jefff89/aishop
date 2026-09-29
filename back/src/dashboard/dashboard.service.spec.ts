import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotFoundException } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { User } from 'src/users/user.entity';
import { Order } from 'src/orders/orders.entity';
import { Address } from 'src/addresses/addresses.entity';
import { CartsService } from 'src/carts/carts.service';
import { emptyCart } from '@shared/contract';

describe('DashboardService', () => {
  let service: DashboardService;
  const userRepo = { findOne: jest.fn() };
  const orderRepo = { find: jest.fn() };
  const addressRepo = { find: jest.fn() };
  const cartsService = { getCart: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DashboardService,
        { provide: getRepositoryToken(User), useValue: userRepo },
        { provide: getRepositoryToken(Order), useValue: orderRepo },
        { provide: getRepositoryToken(Address), useValue: addressRepo },
        { provide: CartsService, useValue: cartsService },
      ],
    }).compile();

    service = module.get<DashboardService>(DashboardService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('projects profile and normalizes role names and memberSince', async () => {
    userRepo.findOne.mockResolvedValue({
      id: 'u1',
      email: 'shopper@example.com',
      firstName: 'Ada',
      lastName: null,
      roles: [{ name: 'admin' }, { name: 'customer' }],
      createdAt: new Date('2026-01-02T03:04:05.000Z'),
    });
    orderRepo.find.mockResolvedValue([]);
    addressRepo.find.mockResolvedValue([]);
    cartsService.getCart.mockResolvedValue(emptyCart());

    const summary = await service.getSummary('u1');

    expect(summary.profile).toEqual({
      id: 'u1',
      email: 'shopper@example.com',
      firstName: 'Ada',
      lastName: null,
      // Mock user rows have no avatarUrl, so the projection null-coalesces it.
      avatarUrl: null,
      roles: ['admin', 'customer'],
      memberSince: '2026-01-02T03:04:05.000Z',
    });
    expect(summary.orderCount).toBe(0);
    expect(summary.lifetimeSpend).toBe(0);
  });

  it('excludes cancelled orders from lifetimeSpend and parses decimal strings', async () => {
    userRepo.findOne.mockResolvedValue({
      id: 'u1',
      email: 'shopper@example.com',
      firstName: 'Ada',
      lastName: 'Lovelace',
      roles: [],
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    orderRepo.find.mockResolvedValue([
      {
        id: 'o2',
        status: 'shipped',
        totalAmount: '19.99',
        trackingNumber: 'TRACK-1',
        createdAt: new Date('2026-02-03T00:00:00.000Z'),
        lineItems: [{ quantity: 2 }, { quantity: 3 }],
      },
      {
        id: 'o1',
        status: 'cancelled',
        totalAmount: '5.00',
        trackingNumber: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        lineItems: [{ quantity: 1 }],
      },
    ]);
    addressRepo.find.mockResolvedValue([]);
    cartsService.getCart.mockResolvedValue(emptyCart());

    const summary = await service.getSummary('u1');

    expect(summary.orderCount).toBe(2);
    expect(summary.lifetimeSpend).toBe(19.99);
    expect(summary.recentOrders[0]).toEqual({
      id: 'o2',
      status: 'shipped',
      totalAmount: 19.99,
      itemCount: 5,
      placedAt: '2026-02-03T00:00:00.000Z',
      trackingNumber: 'TRACK-1',
    });
  });

  it('normalizes addresses and status values', async () => {
    userRepo.findOne.mockResolvedValue({
      id: 'u1',
      email: 'shopper@example.com',
      firstName: null,
      lastName: null,
      roles: [],
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    orderRepo.find.mockResolvedValue([
      {
        id: 'o1',
        status: 'refunded',
        totalAmount: 10,
        trackingNumber: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        lineItems: [],
      },
    ]);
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
        isDefault: 'unexpected-value',
      },
    ]);
    cartsService.getCart.mockResolvedValue(emptyCart());

    const summary = await service.getSummary('u1');

    expect(summary.addresses[0].isDefault).toBe(false);
    expect(summary.recentOrders[0].status).toBe('pending');
  });

  it('falls back safely when cart slice fails', async () => {
    userRepo.findOne.mockResolvedValue({
      id: 'u1',
      email: 'shopper@example.com',
      firstName: null,
      lastName: null,
      roles: [],
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
    orderRepo.find.mockResolvedValue([]);
    addressRepo.find.mockResolvedValue([]);
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
    cartsService.getCart.mockRejectedValue(new Error('cart fail'));

    const summary = await service.getSummary('u1');

    expect(summary.cart).toEqual(emptyCart());
    consoleSpy.mockRestore();
  });

  it('throws NotFoundException when user row missing', async () => {
    userRepo.findOne.mockResolvedValue(null);
    orderRepo.find.mockResolvedValue([]);
    addressRepo.find.mockResolvedValue([]);
    cartsService.getCart.mockResolvedValue(emptyCart());

    await expect(service.getSummary('missing-id')).rejects.toThrow(
      NotFoundException,
    );
  });
});

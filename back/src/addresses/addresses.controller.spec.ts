import { Test, TestingModule } from '@nestjs/testing';
import { AddressesController } from './addresses.controller';
import { AddressesService } from './addresses.service';

describe('AddressesController', () => {
  let controller: AddressesController;
  const service = {
    listForUser: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AddressesController],
      providers: [{ provide: AddressesService, useValue: service }],
    }).compile();

    controller = module.get<AddressesController>(AddressesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('scopes every handler to the JWT user, never to a client-supplied id', async () => {
    const user = { userId: 'u1', email: 'a@example.com', roles: [] };

    await controller.list(user);
    expect(service.listForUser).toHaveBeenCalledWith('u1');

    await controller.create(user, { city: 'London' } as never);
    expect(service.create).toHaveBeenCalledWith('u1', { city: 'London' });

    await controller.update('a1', user, { city: 'Paris' });
    expect(service.update).toHaveBeenCalledWith('a1', 'u1', { city: 'Paris' });

    await controller.remove('a1', user);
    expect(service.remove).toHaveBeenCalledWith('a1', 'u1');
  });
});

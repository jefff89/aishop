import { Test, TestingModule } from '@nestjs/testing';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import type { AuthenticatedUser } from 'src/users/auth/strategies/jwt.strategy';

describe('DashboardController', () => {
  let controller: DashboardController;
  const mockDashboardService = {
    getSummary: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [DashboardController],
      providers: [
        {
          provide: DashboardService,
          useValue: mockDashboardService,
        },
      ],
    }).compile();

    controller = module.get<DashboardController>(DashboardController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates to dashboardService.getSummary with user.userId', async () => {
    const user: AuthenticatedUser = {
      userId: 'user-123',
      email: 'test@example.com',
      roles: ['customer'],
    };
    mockDashboardService.getSummary.mockResolvedValue({ ok: true });

    const result = await controller.getSummary(user);

    expect(mockDashboardService.getSummary).toHaveBeenCalledWith('user-123');
    expect(result).toEqual({ ok: true });
  });
});

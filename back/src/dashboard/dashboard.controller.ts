import { Controller, Get, UseGuards } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from 'src/users/auth/guards/jwt-auth.guard';
import { CurrentUser } from 'src/users/decorators/current-user.decorator';
import type { AuthenticatedUser } from 'src/users/auth/strategies/jwt.strategy';

/**
 * The signed-in shopper's own dashboard.
 *
 * Every route is scoped to `request.user` — the dashboard is never addressed by
 * a userId in the URL, so one user can never read another's account, cart,
 * orders or addresses (Security: IDOR).
 */
@Controller('dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(private dashboardService: DashboardService) {}

  @Get('summary')
  getSummary(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getSummary(user.userId);
  }
}

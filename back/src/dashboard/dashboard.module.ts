import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { User } from 'src/users/user.entity';
import { Order } from 'src/orders/orders.entity';
import { Address } from 'src/addresses/addresses.entity';
import { CartsModule } from 'src/carts/carts.module';

@Module({
  imports: [
    // Read-only repositories for the slices the dashboard projects.
    TypeOrmModule.forFeature([User, Order, Address]),
    // CartsModule exports CartsService so the dashboard reuses the cart
    // projection instead of re-deriving money math.
    CartsModule,
  ],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}

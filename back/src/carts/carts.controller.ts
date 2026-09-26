import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CartsService } from './carts.service';
import { AddCartItemDto } from './dtos/add-cart-item.dto';
import { UpdateCartItemDto } from './dtos/update-cart-item.dto';
import { JwtAuthGuard } from 'src/users/auth/guards/jwt-auth.guard';
import { CurrentUser } from 'src/users/decorators/current-user.decorator';
import type { AuthenticatedUser } from 'src/users/auth/strategies/jwt.strategy';

/**
 * The signed-in user's cart. Every route is scoped to `request.user` — the
 * cart is never addressed by a userId in the URL, so one user can never read
 * or mutate another's cart (Security: IDOR).
 */
@Controller('carts')
@UseGuards(JwtAuthGuard)
export class CartsController {
  constructor(private cartsService: CartsService) {}

  @Get()
  getCart(@CurrentUser() user: AuthenticatedUser) {
    return this.cartsService.getCart(user.userId);
  }

  @Post('items')
  addItem(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: AddCartItemDto,
  ) {
    return this.cartsService.addItem(user.userId, body);
  }

  @Patch('items/:itemId')
  updateItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId') itemId: string,
    @Body() body: UpdateCartItemDto,
  ) {
    return this.cartsService.updateItemQuantity(
      user.userId,
      itemId,
      body.quantity,
    );
  }

  @Delete('items/:itemId')
  removeItem(
    @CurrentUser() user: AuthenticatedUser,
    @Param('itemId') itemId: string,
  ) {
    return this.cartsService.removeItem(user.userId, itemId);
  }

  @Delete()
  clearCart(@CurrentUser() user: AuthenticatedUser) {
    return this.cartsService.clearCart(user.userId);
  }
}

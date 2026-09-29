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
import { JwtAuthGuard } from 'src/users/auth/guards/jwt-auth.guard';
import { CurrentUser } from 'src/users/decorators/current-user.decorator';
import type { AuthenticatedUser } from 'src/users/auth/strategies/jwt.strategy';
import { AddressesService } from './addresses.service';
import { CreateAddressDto } from './dtos/create-address.dto';
import { UpdateAddressDto } from './dtos/update-address.dto';

/**
 * Saved-address CRUD, reachable only with a session JWT.
 *
 * Every handler takes the owner from `request.user` (the JWT strategy's
 * validate), never from the URL or body — the id in `/:id` is only ever matched
 * against that owner inside AddressesService (Security: IDOR).
 */
@Controller('addresses')
@UseGuards(JwtAuthGuard)
export class AddressesController {
  constructor(private readonly addressesService: AddressesService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.addressesService.listForUser(user.userId);
  }

  @Post()
  create(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: CreateAddressDto,
  ) {
    return this.addressesService.create(user.userId, body);
  }

  @Patch('/:id')
  update(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: UpdateAddressDto,
  ) {
    return this.addressesService.update(id, user.userId, body);
  }

  @Delete('/:id')
  remove(@Param('id') id: string, @CurrentUser() user: AuthenticatedUser) {
    return this.addressesService.remove(id, user.userId);
  }
}

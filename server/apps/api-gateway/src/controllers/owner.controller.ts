import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { PATTERNS, Role, type AuthUser } from '../../../../libs/common/src/index.js';
import { CurrentUser, Roles } from '../auth/decorators.js';
import { CreateCarDto, UpdateCarDto } from '../dto.js';
import { RemoteService } from '../remote.service.js';

/** Car owners manage their own cars here. */
@Roles(Role.OWNER)
@Controller('owner/cars')
export class OwnerController {
  constructor(private readonly remote: RemoteService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.remote.car(PATTERNS.CAR.LIST_BY_OWNER, { ownerId: user.id });
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateCarDto) {
    return this.remote.car(PATTERNS.CAR.CREATE, { ownerId: user.id, car: dto });
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateCarDto) {
    return this.remote.car(PATTERNS.CAR.UPDATE, { ownerId: user.id, id, car: dto });
  }
}

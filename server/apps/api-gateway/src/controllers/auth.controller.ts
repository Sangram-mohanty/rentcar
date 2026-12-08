import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { PATTERNS, type AuthUser } from '../../../../libs/common/src/index.js';
import { CurrentUser, Public } from '../auth/decorators.js';
import { LoginDto, RegisterDto } from '../dto.js';
import { RemoteService } from '../remote.service.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly remote: RemoteService) {}

  @Public()
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.remote.auth(PATTERNS.AUTH.REGISTER, dto);
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.remote.auth(PATTERNS.AUTH.LOGIN, dto);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.remote.auth(PATTERNS.AUTH.GET_USER, { id: user.id });
  }
}

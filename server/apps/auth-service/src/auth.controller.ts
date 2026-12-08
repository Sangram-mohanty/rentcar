import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { PanStatus, PATTERNS, Role } from '../../../libs/common/src/index.js';
import { AuthService, type RegisterInput } from './auth.service.js';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @MessagePattern(PATTERNS.AUTH.REGISTER)
  register(@Payload() data: RegisterInput) {
    return this.auth.register(data);
  }

  @MessagePattern(PATTERNS.AUTH.LOGIN)
  login(@Payload() data: { email: string; password: string }) {
    return this.auth.login(data.email, data.password);
  }

  @MessagePattern(PATTERNS.AUTH.GET_USER)
  getUser(@Payload() data: { id: string }) {
    return this.auth.getUser(data.id);
  }

  @MessagePattern(PATTERNS.AUTH.GET_USERS_BY_IDS)
  getUsersByIds(@Payload() data: { ids: string[] }) {
    return this.auth.getUsersByIds(data.ids);
  }

  @MessagePattern(PATTERNS.AUTH.LIST_USERS)
  listUsers(@Payload() data: { role?: Role; panStatus?: PanStatus; search?: string }) {
    return this.auth.listUsers(data);
  }

  @MessagePattern(PATTERNS.AUTH.SET_PAN_STATUS)
  setPanStatus(@Payload() data: { id: string; status: PanStatus; remarks?: string }) {
    return this.auth.setPanStatus(data.id, data.status, data.remarks);
  }

  @MessagePattern(PATTERNS.AUTH.SET_ACTIVE)
  setActive(@Payload() data: { id: string; isActive: boolean }) {
    return this.auth.setActive(data.id, data.isActive);
  }
}

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnApplicationBootstrap,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import {
  appConfig,
  normalizePan,
  PanStatus,
  Role,
  validatePan,
  type JwtPayload,
} from '../../../libs/common/src/index.js';
import { User, type UserDocument } from './user.schema.js';

export interface RegisterInput {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: Role.CUSTOMER | Role.OWNER;
  pan: string;
  panName: string;
  address?: string;
  city?: string;
}

/** Hash compared against when the email is unknown, so login timing doesn't leak which emails exist. */
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

@Injectable()
export class AuthService implements OnApplicationBootstrap {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    private readonly jwt: JwtService,
  ) {}

  /** Creates the first admin account from ADMIN_EMAIL / ADMIN_PASSWORD if none exists. */
  async onApplicationBootstrap(): Promise<void> {
    const exists = await this.users.exists({ role: Role.ADMIN });
    if (exists) return;
    await this.users.create({
      name: appConfig.admin.name,
      email: appConfig.admin.email,
      phone: '0000000000',
      passwordHash: await bcrypt.hash(appConfig.admin.password, 10),
      role: Role.ADMIN,
      panStatus: PanStatus.VERIFIED,
    });
    this.logger.log(`Seeded admin account ${appConfig.admin.email}`);
  }

  async register(input: RegisterInput) {
    if (![Role.CUSTOMER, Role.OWNER].includes(input.role)) {
      throw new BadRequestException('You can only register as a customer or a car owner');
    }
    const pan = normalizePan(input.pan);
    const check = validatePan(pan, { individualOnly: false });
    if (!check.valid) throw new BadRequestException(check.reason);

    const email = input.email.trim().toLowerCase();
    if (await this.users.exists({ email })) {
      throw new ConflictException('This email is already registered');
    }
    if (await this.users.exists({ pan })) {
      throw new ConflictException('This PAN is already registered with another account');
    }

    const user = await this.users.create({
      name: input.name,
      email,
      phone: input.phone,
      passwordHash: await bcrypt.hash(input.password, 10),
      role: input.role,
      pan,
      panName: input.panName,
      panStatus: PanStatus.PENDING,
      address: input.address,
      city: input.city,
    });
    return this.withToken(user);
  }

  async login(email: string, password: string) {
    const user = await this.users.findOne({ email: (email ?? '').trim().toLowerCase() });
    const ok = await bcrypt.compare(password ?? '', user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new UnauthorizedException('Invalid email or password');
    if (!user.isActive) throw new ForbiddenException('Your account has been blocked. Contact support.');
    return this.withToken(user);
  }

  async getUser(id: string) {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  getUsersByIds(ids: string[]) {
    return this.users.find({ _id: { $in: ids ?? [] } });
  }

  listUsers(filter: { role?: Role; panStatus?: PanStatus; search?: string }) {
    const query: Record<string, unknown> = {};
    if (filter.role) query.role = filter.role;
    if (filter.panStatus) query.panStatus = filter.panStatus;
    if (filter.search) {
      const rx = new RegExp(filter.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: rx }, { email: rx }, { phone: rx }, { pan: rx }];
    }
    return this.users.find(query).sort({ createdAt: -1 });
  }

  async setPanStatus(id: string, status: PanStatus, remarks?: string) {
    if (!Object.values(PanStatus).includes(status)) throw new BadRequestException('Invalid PAN status');
    const user = await this.users.findByIdAndUpdate(
      id,
      { panStatus: status, panRemarks: remarks ?? '' },
      { new: true },
    );
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async setActive(id: string, isActive: boolean) {
    const user = await this.users.findById(id);
    if (!user) throw new NotFoundException('User not found');
    if (user.role === Role.ADMIN) throw new BadRequestException('Admin accounts cannot be blocked');
    user.isActive = isActive;
    return user.save();
  }

  private async withToken(user: UserDocument) {
    const payload: JwtPayload = {
      sub: String(user._id),
      role: user.role,
      name: user.name,
      email: user.email,
    };
    return { accessToken: await this.jwt.signAsync(payload), user };
  }
}

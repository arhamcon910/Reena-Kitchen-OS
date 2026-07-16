import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiOkResponse,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { Role } from '@prisma/client';
import { AuthService, SafeUser } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { LogoutDto } from './dto/logout.dto';
import { VerifyEmailDto } from './dto/verify-email.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { extractRequestMeta } from './utils/request-meta.util';

/** req.user shape after JwtAuthGuard (JwtStrategy.validate's return value). */
interface JwtAuthenticatedRequest extends Request {
  user: { id: string; email: string; role: Role };
}

/** req.user shape after LocalAuthGuard (AuthService.validateUser's return value). */
interface LocalAuthenticatedRequest extends Request {
  user: SafeUser;
}

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  @ApiOperation({ summary: 'Register a new user' })
  @ApiOkResponse({
    description: 'User registered � returns access + refresh tokens',
  })
  register(@Body() dto: RegisterDto, @Req() req: Request) {
    return this.authService.register(dto, extractRequestMeta(req));
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @UseGuards(LocalAuthGuard)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiBody({ type: LoginDto })
  @ApiOkResponse({ description: 'Returns access + refresh tokens' })
  login(@Req() req: LocalAuthenticatedRequest) {
    return this.authService.login(req.user, extractRequestMeta(req));
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Rotate a refresh token for a new access + refresh token pair',
  })
  @ApiOkResponse({ description: 'Returns a new access + refresh token pair' })
  refresh(@Body() dto: RefreshTokenDto, @Req() req: Request) {
    return this.authService.refresh(dto.refreshToken, extractRequestMeta(req));
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log out the current session' })
  @ApiOkResponse({ description: 'Session invalidated' })
  logout(@Body() dto: LogoutDto, @Req() req: JwtAuthenticatedRequest) {
    return this.authService.logout(
      dto.refreshToken,
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @Post('logout-all')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log out of every active session' })
  @ApiOkResponse({ description: 'All sessions invalidated' })
  logoutAll(@Req() req: JwtAuthenticatedRequest) {
    return this.authService.logoutAll(req.user.id, extractRequestMeta(req));
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @Get('me')
  @ApiOperation({ summary: "Get the current authenticated user's profile" })
  @ApiOkResponse({ description: 'Current user profile' })
  me(@Req() req: JwtAuthenticatedRequest) {
    return this.authService.me(req.user.id);
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @Get('sessions')
  @ApiOperation({ summary: "List the current user's active sessions" })
  @ApiOkResponse({
    description: 'Active sessions (device, browser, OS, IP, timestamps)',
  })
  sessions(@Req() req: JwtAuthenticatedRequest) {
    return this.authService.listSessions(req.user.id);
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Verify an email address using a verification token',
  })
  @ApiOkResponse({ description: 'Email verified' })
  verifyEmail(@Body() dto: VerifyEmailDto, @Req() req: Request) {
    return this.authService.verifyEmail(dto.token, extractRequestMeta(req));
  }

  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth('JWT')
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Resend the email verification token for the current user',
  })
  @ApiOkResponse({ description: 'Verification email sent' })
  resendVerification(@Req() req: JwtAuthenticatedRequest) {
    return this.authService.resendVerification(
      req.user.id,
      extractRequestMeta(req),
    );
  }

  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Request a password reset token' })
  @ApiOkResponse({
    description:
      'Generic confirmation message (does not reveal if the email exists)',
  })
  forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    return this.authService.forgotPassword(dto.email, extractRequestMeta(req));
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reset a password using a reset token' })
  @ApiOkResponse({ description: 'Password reset; all sessions revoked' })
  resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    return this.authService.resetPassword(
      dto.token,
      dto.newPassword,
      extractRequestMeta(req),
    );
  }

  /**
   * RBAC framework demonstration/verification endpoint (PKG-0005 task 11).
   * Not a business feature � exists so @Roles()/RolesGuard can be exercised
   * and verified end-to-end. Safe to remove once a real admin-only route
   * exists in a future package.
   */
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @ApiBearerAuth('JWT')
  @Get('admin-check')
  @ApiOperation({
    summary: '[RBAC demo] Returns 200 only for ADMIN-role users',
  })
  adminCheck() {
    return { message: 'RBAC check passed � you are an ADMIN' };
  }
}

import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { unlink } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../auth/audit/audit.service';
import { RequestMeta } from '../auth/utils/request-meta.util';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateContactDto } from './dto/update-contact.dto';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdatePresenceDto } from './dto/update-presence.dto';

const AVATAR_DIR = join(process.cwd(), 'uploads', 'avatars');

@Injectable()
export class UserProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getProfile(userId: string) {
    const profile = await this.prisma.userProfile.findUnique({
      where: { userId },
    });
    if (profile) return profile;
    return this.prisma.userProfile.create({ data: { userId } });
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
    meta: RequestMeta,
  ) {
    await this.getProfile(userId); // ensures a row exists
    const updated = await this.prisma.userProfile.update({
      where: { userId },
      data: {
        ...dto,
        dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : undefined,
      },
    });
    await this.audit.log('PROFILE_UPDATED', userId, meta);
    return updated;
  }

  async getContact(userId: string) {
    const contact = await this.prisma.userContact.findUnique({
      where: { userId },
    });
    if (contact) return contact;
    return this.prisma.userContact.create({ data: { userId } });
  }

  async updateContact(userId: string, dto: UpdateContactDto) {
    await this.getContact(userId);
    return this.prisma.userContact.update({ where: { userId }, data: dto });
  }

  async listAddresses(userId: string) {
    return this.prisma.userAddress.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createAddress(userId: string, dto: CreateAddressDto) {
    return this.prisma.userAddress.create({ data: { ...dto, userId } });
  }

  async updateAddress(
    userId: string,
    addressId: string,
    dto: UpdateAddressDto,
  ) {
    const address = await this.prisma.userAddress.findUnique({
      where: { id: addressId },
    });
    if (!address || address.userId !== userId) {
      throw new NotFoundException('Address not found');
    }
    return this.prisma.userAddress.update({
      where: { id: addressId },
      data: dto,
    });
  }

  async deleteAddress(userId: string, addressId: string) {
    const address = await this.prisma.userAddress.findUnique({
      where: { id: addressId },
    });
    if (!address || address.userId !== userId) {
      throw new NotFoundException('Address not found');
    }
    await this.prisma.userAddress.delete({ where: { id: addressId } });
    return { message: 'Address deleted' };
  }

  async getPreferences(userId: string) {
    const prefs = await this.prisma.userPreferences.findUnique({
      where: { userId },
    });
    if (prefs) return prefs;
    return this.prisma.userPreferences.create({ data: { userId } });
  }

  async updatePreferences(userId: string, dto: UpdatePreferencesDto) {
    await this.getPreferences(userId);
    return this.prisma.userPreferences.update({
      where: { userId },
      data: dto as never,
    });
  }

  async getPresence(userId: string) {
    const presence = await this.prisma.userPresence.findUnique({
      where: { userId },
    });
    if (presence) return presence;
    return this.prisma.userPresence.create({ data: { userId } });
  }

  async updatePresence(userId: string, dto: UpdatePresenceDto) {
    await this.getPresence(userId);
    return this.prisma.userPresence.update({
      where: { userId },
      data: { status: dto.status, lastSeenAt: new Date() },
    });
  }

  /**
   * Saves an uploaded avatar file (already validated + written to disk by
   * the controller's Multer interceptor), replacing any previous avatar
   * file, and updates the profile's avatarUrl.
   */
  async setAvatar(userId: string, filename: string) {
    const profile = await this.getProfile(userId);

    if (profile.avatarUrl) {
      const oldPath = join(
        AVATAR_DIR,
        profile.avatarUrl.split('/').pop() ?? '',
      );
      if (existsSync(oldPath)) {
        await unlink(oldPath).catch(() => undefined);
      }
    }

    const avatarUrl = `/uploads/avatars/${filename}`;
    return this.prisma.userProfile.update({
      where: { userId },
      data: { avatarUrl },
    });
  }

  async deleteAvatar(userId: string) {
    const profile = await this.getProfile(userId);
    if (!profile.avatarUrl) {
      throw new NotFoundException('No avatar to delete');
    }

    const filePath = join(AVATAR_DIR, profile.avatarUrl.split('/').pop() ?? '');
    if (existsSync(filePath)) {
      await unlink(filePath).catch(() => undefined);
    }

    await this.prisma.userProfile.update({
      where: { userId },
      data: { avatarUrl: null },
    });
    return { message: 'Avatar deleted' };
  }

  /** Guard helper used by address mutation endpoints to double-check ownership. */
  assertOwnership(resourceUserId: string, requestingUserId: string) {
    if (resourceUserId !== requestingUserId) {
      throw new ForbiddenException('You do not own this resource');
    }
  }
}

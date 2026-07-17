import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import { UpdateEmploymentDto } from './dto/update-employment.dto';

@Injectable()
export class DepartmentsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(organizationId: string, dto: CreateDepartmentDto) {
    try {
      return await this.prisma.department.create({
        data: { organizationId, name: dto.name },
      });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          'A department with this name already exists in this organization',
        );
      }
      throw err;
    }
  }

  async list(organizationId: string) {
    return this.prisma.department.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
    });
  }

  async getEmployment(userId: string, organizationId: string) {
    const employment = await this.prisma.userEmployment.findUnique({
      where: { userId_organizationId: { userId, organizationId } },
      include: { department: true },
    });
    if (!employment) {
      throw new NotFoundException(
        'No employment record for this user in this organization',
      );
    }
    return employment;
  }

  /** Creates or updates the employment record for (userId, organizationId). */
  async upsertEmployment(
    userId: string,
    organizationId: string,
    dto: UpdateEmploymentDto,
  ) {
    const data = {
      ...dto,
      joiningDate: dto.joiningDate ? new Date(dto.joiningDate) : undefined,
    };

    return this.prisma.userEmployment.upsert({
      where: { userId_organizationId: { userId, organizationId } },
      create: { userId, organizationId, ...data },
      update: data,
      include: { department: true },
    });
  }
}

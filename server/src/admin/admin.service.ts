import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { License } from '../database/entities/license.entity';
import { Activation } from '../database/entities/activation.entity';
import { User } from '../database/entities/user.entity';
import { CreateLicenseDto } from './dto/create-license.dto';

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(License)
    private readonly licenseRepo: Repository<License>,
    @InjectRepository(Activation)
    private readonly activationRepo: Repository<Activation>,
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
  ) {}

  async listLicenses() {
    return this.licenseRepo.find({
      relations: ['user', 'activations'],
      order: { createdAt: 'DESC' },
    });
  }

  async createLicense(dto: CreateLicenseDto): Promise<License> {
    const serialKey = this.generateSerial();
    const license = this.licenseRepo.create({
      serialKey,
      userId: dto.userId,
      maxDevices: dto.maxDevices,
      expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : undefined,
    });
    return this.licenseRepo.save(license);
  }

  async revokeLicense(id: string): Promise<License> {
    const license = await this.licenseRepo.findOne({ where: { id } });
    if (!license) {
      throw new NotFoundException('License not found');
    }
    license.isRevoked = true;
    return this.licenseRepo.save(license);
  }

  async listActivations(licenseId?: string) {
    const where = licenseId ? { licenseId } : {};
    return this.activationRepo.find({
      where,
      relations: ['license'],
      order: { lastHeartbeatAt: 'DESC' },
    });
  }

  async listUsers() {
    return this.userRepo.find({ order: { createdAt: 'DESC' } });
  }

  private generateSerial(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    const segment = () =>
      Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `${segment()}-${segment()}-${segment()}-${segment()}`;
  }
}

import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, DataSource } from 'typeorm';
import { License } from '../database/entities/license.entity';
import { Activation } from '../database/entities/activation.entity';
import { LicenseTokenService } from './license-token.service';
import { ActivateDto } from './dto/activate.dto';
import { HeartbeatDto } from './dto/heartbeat.dto';
import { DeactivateDto } from './dto/deactivate.dto';

export const LicenseErrorCode = {
  INVALID_SERIAL: 'INVALID_SERIAL',
  LICENSE_EXPIRED: 'LICENSE_EXPIRED',
  LICENSE_REVOKED: 'LICENSE_REVOKED',
  MAX_DEVICES_EXCEEDED: 'MAX_DEVICES_EXCEEDED',
  INVALID_TOKEN: 'INVALID_TOKEN',
  ACTIVATION_NOT_FOUND: 'ACTIVATION_NOT_FOUND',
} as const;

@Injectable()
export class LicensesService {
  constructor(
    @InjectRepository(License)
    private readonly licenseRepo: Repository<License>,
    @InjectRepository(Activation)
    private readonly activationRepo: Repository<Activation>,
    private readonly dataSource: DataSource,
    private readonly tokenService: LicenseTokenService,
  ) {}

  async activate(dto: ActivateDto, ipAddress: string) {
    return this.dataSource.transaction('SERIALIZABLE', async (manager) => {
      // Advisory lock per serial key to prevent race conditions
      const lockKey = this.serialToLockKey(dto.serial);
      await manager.query(`SELECT pg_advisory_xact_lock($1)`, [lockKey]);

      const license = await manager.findOne(License, {
        where: { serialKey: dto.serial },
        relations: ['activations'],
      });

      if (!license) {
        throw new NotFoundException({
          error: LicenseErrorCode.INVALID_SERIAL,
          message: 'License serial key not found',
        });
      }

      if (license.isRevoked) {
        throw new BadRequestException({
          error: LicenseErrorCode.LICENSE_REVOKED,
          message: 'This license has been revoked',
        });
      }

      if (license.expiresAt && new Date(license.expiresAt) < new Date()) {
        throw new BadRequestException({
          error: LicenseErrorCode.LICENSE_EXPIRED,
          message: 'This license has expired',
        });
      }

      const activeActivations = license.activations.filter((a) => a.isActive);

      // Check if this HWID already has an activation
      const existing = activeActivations.find((a) => a.hwid === dto.hwid);
      if (!existing) {
        if (activeActivations.length >= license.maxDevices) {
          throw new ConflictException({
            error: LicenseErrorCode.MAX_DEVICES_EXCEEDED,
            message: `License allows max ${license.maxDevices} device(s)`,
          });
        }

        // Create new activation
        const activation = manager.create(Activation, {
          licenseId: license.id,
          hwid: dto.hwid,
          ipAddress,
          lastHeartbeatAt: new Date(),
          isActive: true,
        });
        await manager.save(Activation, activation);
      } else {
        // Update heartbeat for existing activation
        existing.lastHeartbeatAt = new Date();
        existing.ipAddress = ipAddress;
        await manager.save(Activation, existing);
      }

      const now = new Date();
      const token = this.tokenService.sign({
        serial: license.serialKey,
        hwid: dto.hwid,
        expires_at: license.expiresAt?.toISOString() ?? '',
        issued_at: now.toISOString(),
      });

      return {
        token,
        grace_until: LicenseTokenService.generateGraceUntil(72),
        expires_at: license.expiresAt?.toISOString(),
      };
    });
  }

  async heartbeat(dto: HeartbeatDto, ipAddress: string) {
    let payload: ReturnType<LicenseTokenService['verify']>;
    try {
      payload = this.tokenService.verify(dto.token);
    } catch {
      throw new BadRequestException({
        error: LicenseErrorCode.INVALID_TOKEN,
        message: 'Token signature invalid or expired',
      });
    }

    if (payload.hwid !== dto.hwid) {
      throw new BadRequestException({
        error: LicenseErrorCode.INVALID_TOKEN,
        message: 'HWID mismatch',
      });
    }

    const license = await this.licenseRepo.findOne({
      where: { serialKey: payload.serial },
    });

    if (!license || license.isRevoked) {
      throw new BadRequestException({
        error: license?.isRevoked ? LicenseErrorCode.LICENSE_REVOKED : LicenseErrorCode.INVALID_SERIAL,
        message: license?.isRevoked ? 'License revoked' : 'License not found',
      });
    }

    if (license.expiresAt && new Date(license.expiresAt) < new Date()) {
      throw new BadRequestException({
        error: LicenseErrorCode.LICENSE_EXPIRED,
        message: 'License has expired',
      });
    }

    await this.activationRepo.update(
      { licenseId: license.id, hwid: dto.hwid, isActive: true },
      { lastHeartbeatAt: new Date(), ipAddress },
    );

    return {
      status: 'ok',
      grace_until: LicenseTokenService.generateGraceUntil(72),
    };
  }

  async deactivate(dto: DeactivateDto) {
    let payload: ReturnType<LicenseTokenService['verify']>;
    try {
      payload = this.tokenService.verify(dto.token);
    } catch {
      throw new BadRequestException({
        error: LicenseErrorCode.INVALID_TOKEN,
        message: 'Token signature invalid',
      });
    }

    if (payload.hwid !== dto.hwid) {
      throw new BadRequestException({
        error: LicenseErrorCode.INVALID_TOKEN,
        message: 'HWID mismatch',
      });
    }

    const license = await this.licenseRepo.findOne({
      where: { serialKey: payload.serial },
    });

    if (!license) {
      throw new NotFoundException({
        error: LicenseErrorCode.INVALID_SERIAL,
        message: 'License not found',
      });
    }

    const result = await this.activationRepo.update(
      { licenseId: license.id, hwid: dto.hwid, isActive: true },
      { isActive: false },
    );

    if (!result.affected || result.affected === 0) {
      throw new NotFoundException({
        error: LicenseErrorCode.ACTIVATION_NOT_FOUND,
        message: 'No active activation found for this device',
      });
    }

    return { status: 'deactivated' };
  }

  private serialToLockKey(serial: string): number {
    let hash = 0;
    for (let i = 0; i < serial.length; i++) {
      hash = (hash << 5) - hash + serial.charCodeAt(i);
      hash |= 0;
    }
    return Math.abs(hash);
  }
}

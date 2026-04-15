import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { LicensesService } from './licenses.service';
import { LicenseTokenService } from './license-token.service';
import { License } from '../database/entities/license.entity';
import { Activation } from '../database/entities/activation.entity';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';

const mockLicense = (overrides = {}): Partial<License> => ({
  id: 'license-uuid',
  serialKey: 'ABCD-EFGH-IJKL-MNOP',
  maxDevices: 2,
  isRevoked: false,
  expiresAt: new Date(Date.now() + 86400000 * 365),
  activations: [],
  ...overrides,
});

describe('LicensesService', () => {
  let service: LicensesService;
  let tokenService: LicenseTokenService;

  const mockLicenseRepo = { findOne: jest.fn(), update: jest.fn() };
  const mockActivationRepo = { update: jest.fn() };
  const mockDataSource = {
    transaction: jest.fn(),
  };
  const mockTokenService = {
    sign: jest.fn().mockReturnValue('signed.token.here'),
    verify: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LicensesService,
        { provide: getRepositoryToken(License), useValue: mockLicenseRepo },
        { provide: getRepositoryToken(Activation), useValue: mockActivationRepo },
        { provide: DataSource, useValue: mockDataSource },
        { provide: LicenseTokenService, useValue: mockTokenService },
      ],
    }).compile();

    service = module.get<LicensesService>(LicensesService);
    tokenService = module.get<LicenseTokenService>(LicenseTokenService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('activate', () => {
    it('should issue a token for a valid license and new HWID', async () => {
      const license = mockLicense({ activations: [] });
      mockDataSource.transaction.mockImplementation(async (_iso, cb) => {
        return cb({
          query: jest.fn(),
          findOne: jest.fn().mockResolvedValue(license),
          create: jest.fn().mockReturnValue({}),
          save: jest.fn(),
        });
      });

      const result = await service.activate(
        { serial: 'ABCD-EFGH-IJKL-MNOP', hwid: 'a'.repeat(64) },
        '127.0.0.1',
      );

      expect(result.token).toBe('signed.token.here');
      expect(result.grace_until).toBeDefined();
    });

    it('should reject a revoked license', async () => {
      const license = mockLicense({ isRevoked: true, activations: [] });
      mockDataSource.transaction.mockImplementation(async (_iso, cb) =>
        cb({
          query: jest.fn(),
          findOne: jest.fn().mockResolvedValue(license),
        }),
      );

      await expect(
        service.activate({ serial: 'ABCD-EFGH-IJKL-MNOP', hwid: 'a'.repeat(64) }, '127.0.0.1'),
      ).rejects.toThrow(BadRequestException);
    });

    it('should reject when max_devices exceeded', async () => {
      const activeActivation = { hwid: 'b'.repeat(64), isActive: true };
      const license = mockLicense({ maxDevices: 1, activations: [activeActivation] });
      mockDataSource.transaction.mockImplementation(async (_iso, cb) =>
        cb({
          query: jest.fn(),
          findOne: jest.fn().mockResolvedValue(license),
        }),
      );

      await expect(
        service.activate({ serial: 'ABCD-EFGH-IJKL-MNOP', hwid: 'a'.repeat(64) }, '127.0.0.1'),
      ).rejects.toThrow(ConflictException);
    });

    it('should allow re-activation from the same HWID', async () => {
      const hwid = 'a'.repeat(64);
      const existingActivation = { hwid, isActive: true, lastHeartbeatAt: new Date(), ipAddress: '' };
      const license = mockLicense({ maxDevices: 1, activations: [existingActivation] });
      const mockSave = jest.fn();
      mockDataSource.transaction.mockImplementation(async (_iso, cb) =>
        cb({
          query: jest.fn(),
          findOne: jest.fn().mockResolvedValue(license),
          save: mockSave,
        }),
      );

      const result = await service.activate({ serial: 'ABCD-EFGH-IJKL-MNOP', hwid }, '127.0.0.1');
      expect(result.token).toBeDefined();
    });
  });

  describe('heartbeat', () => {
    it('should return ok for a valid token', async () => {
      const hwid = 'a'.repeat(64);
      mockTokenService.verify.mockReturnValue({ serial: 'ABCD-EFGH-IJKL-MNOP', hwid });
      mockLicenseRepo.findOne.mockResolvedValue(
        mockLicense({ expiresAt: new Date(Date.now() + 86400000) }),
      );
      mockActivationRepo.update.mockResolvedValue({ affected: 1 });

      const result = await service.heartbeat({ hwid, token: 'valid.token' }, '127.0.0.1');
      expect(result.status).toBe('ok');
      expect(result.grace_until).toBeDefined();
    });

    it('should reject an invalid token', async () => {
      mockTokenService.verify.mockImplementation(() => {
        throw new Error('invalid signature');
      });

      await expect(
        service.heartbeat({ hwid: 'a'.repeat(64), token: 'bad.token' }, '127.0.0.1'),
      ).rejects.toThrow(BadRequestException);
    });
  });
});

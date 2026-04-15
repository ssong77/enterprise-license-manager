import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as crypto from 'crypto';
import * as jwt from 'jsonwebtoken';

export interface LicenseTokenPayload {
  serial: string;
  hwid: string;
  expires_at: string;
  issued_at: string;
}

@Injectable()
export class LicenseTokenService implements OnModuleInit {
  private privateKey: string;
  private publicKey: string;

  constructor(private readonly config: ConfigService) {}

  onModuleInit() {
    const privatePath = this.config.get('RSA_PRIVATE_KEY_PATH');
    const publicPath = this.config.get('RSA_PUBLIC_KEY_PATH');

    if (!privatePath || !publicPath) {
      throw new Error('RSA_PRIVATE_KEY_PATH and RSA_PUBLIC_KEY_PATH must be set');
    }

    this.privateKey = fs.readFileSync(privatePath, 'utf8');
    this.publicKey = fs.readFileSync(publicPath, 'utf8');
  }

  sign(payload: LicenseTokenPayload): string {
    return jwt.sign(payload, this.privateKey, { algorithm: 'RS256' });
  }

  verify(token: string): LicenseTokenPayload {
    return jwt.verify(token, this.publicKey, { algorithms: ['RS256'] }) as LicenseTokenPayload;
  }

  getPublicKeyPem(): string {
    return this.publicKey;
  }

  static generateGraceUntil(hoursFromNow = 72): string {
    const d = new Date();
    d.setHours(d.getHours() + hoursFromNow);
    return d.toISOString();
  }
}

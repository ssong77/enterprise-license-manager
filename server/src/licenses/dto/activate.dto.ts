import { IsString, Matches, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class ActivateDto {
  @ApiProperty({ example: 'ABCD-EFGH-IJKL-MNOP' })
  @IsString()
  @Matches(/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/, {
    message: 'serial must be in XXXX-XXXX-XXXX-XXXX format',
  })
  serial: string;

  @ApiProperty({ description: 'SHA-256 of hardware fingerprint' })
  @IsString()
  @Length(64, 64, { message: 'hwid must be a 64-char SHA-256 hex string' })
  hwid: string;
}

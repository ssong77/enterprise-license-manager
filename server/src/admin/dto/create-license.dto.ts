import { IsString, IsOptional, IsInt, Min, IsDateString, IsUUID } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateLicenseDto {
  @ApiProperty({ required: false, description: 'User UUID to assign license to' })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiProperty({ default: 1 })
  @IsInt()
  @Min(1)
  maxDevices: number;

  @ApiProperty({ required: false, example: '2027-01-01T00:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  expiresAt?: string;
}

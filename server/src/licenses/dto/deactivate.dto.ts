import { IsString, Length } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class DeactivateDto {
  @ApiProperty()
  @IsString()
  @Length(64, 64)
  hwid: string;

  @ApiProperty()
  @IsString()
  token: string;
}

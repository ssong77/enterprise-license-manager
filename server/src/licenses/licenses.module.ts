import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { LicensesController } from './licenses.controller';
import { LicensesService } from './licenses.service';
import { LicenseTokenService } from './license-token.service';
import { License } from '../database/entities/license.entity';
import { Activation } from '../database/entities/activation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([License, Activation])],
  controllers: [LicensesController],
  providers: [LicensesService, LicenseTokenService],
  exports: [LicenseTokenService],
})
export class LicensesModule {}

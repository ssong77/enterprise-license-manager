import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { License } from '../database/entities/license.entity';
import { Activation } from '../database/entities/activation.entity';
import { User } from '../database/entities/user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([License, Activation, User])],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}

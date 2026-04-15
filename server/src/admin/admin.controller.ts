import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AdminService } from './admin.service';
import { CreateLicenseDto } from './dto/create-license.dto';

@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('licenses')
  @ApiOperation({ summary: 'List all licenses' })
  listLicenses() {
    return this.adminService.listLicenses();
  }

  @Post('licenses')
  @ApiOperation({ summary: 'Create a new license serial key' })
  createLicense(@Body() dto: CreateLicenseDto) {
    return this.adminService.createLicense(dto);
  }

  @Patch('licenses/:id/revoke')
  @ApiOperation({ summary: 'Revoke a license' })
  revokeLicense(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.revokeLicense(id);
  }

  @Get('activations')
  @ApiOperation({ summary: 'List activations (optionally filter by licenseId)' })
  listActivations(@Query('licenseId') licenseId?: string) {
    return this.adminService.listActivations(licenseId);
  }

  @Get('users')
  @ApiOperation({ summary: 'List all users' })
  listUsers() {
    return this.adminService.listUsers();
  }
}

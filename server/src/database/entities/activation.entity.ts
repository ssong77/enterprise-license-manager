import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { License } from './license.entity';

@Entity('activations')
@Index(['licenseId', 'hwid'], { unique: true })
export class Activation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  licenseId: string;

  @Column()
  hwid: string;

  @Column({ nullable: true })
  ipAddress: string;

  @Column({ nullable: true, type: 'timestamptz' })
  lastHeartbeatAt: Date;

  @Column({ default: true })
  isActive: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @ManyToOne(() => License, (license) => license.activations)
  @JoinColumn({ name: 'licenseId' })
  license: License;
}

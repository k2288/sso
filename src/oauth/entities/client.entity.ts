import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity('oauth_clients')
export class OAuthClient {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  name: string;

  @Column()
  redirectUri: string;

  @Column()
  clientId: string;

  @Column()
  clientSecret: string;

  @Column({ type: 'varchar', length: 2048, nullable: true })
  allowedScopes: string | null; // space-delimited list

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
} 
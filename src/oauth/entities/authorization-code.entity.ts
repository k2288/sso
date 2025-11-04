import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index } from 'typeorm';

/**
 * AuthorizationCode represents a one-time authorization code issued during the
 * OAuth2 Authorization Code flow. Codes are bound to a client, user, and redirectUri,
 * support optional PKCE (codeChallenge/method), and expire after a short TTL.
 */
@Entity('oauth_authorization_codes')
export class AuthorizationCode {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 255 })
  code: string;

  @Column({ type: 'varchar', length: 255 })
  clientId: string;

  @Column({ type: 'varchar', length: 255 })
  userId: string;

  @Column({ type: 'varchar', length: 1024, nullable: true })
  scope: string | null;

  @Column({ type: 'varchar', length: 1024 })
  redirectUri: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  codeChallenge: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  codeChallengeMethod: string | null; // "S256" | "plain"

  @Column({ type: 'varchar', length: 1024, nullable: true })
  state: string | null;

  @Column({ type: 'timestamp' })
  expiresAt: Date;

  @Column({ type: 'boolean', default: false })
  isConsumed: boolean;

  @CreateDateColumn()
  createdAt: Date;
}



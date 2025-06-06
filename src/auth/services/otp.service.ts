import { Injectable } from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject } from '@nestjs/common';
import { Cache } from 'cache-manager';
import { randomInt } from 'crypto';

@Injectable()
export class OtpService {
  private readonly OTP_EXPIRY = 300; // 5 minutes in seconds
  private readonly OTP_LENGTH = 6;
  private readonly MAX_ATTEMPTS = 3;

  constructor(
    @Inject(CACHE_MANAGER)
    private cacheManager: Cache,
  ) {}

  private generateOtp(): string {
    return randomInt(100000, 999999).toString();
  }

  private getOtpKey(email: string): string {
    return `otp:${email}`;
  }

  private getAttemptsKey(email: string): string {
    return `otp_attempts:${email}`;
  }

  async generateAndStoreOtp(email: string): Promise<string> {
    const otp = this.generateOtp();
    const otpKey = this.getOtpKey(email);
    const attemptsKey = this.getAttemptsKey(email);

    // Store OTP with expiry
    await this.cacheManager.set(otpKey, otp, this.OTP_EXPIRY * 1000);
    
    // Reset attempts counter
    await this.cacheManager.set(attemptsKey, 0, this.OTP_EXPIRY * 1000);

    return otp;
  }

  async verifyOtp(email: string, otp: string): Promise<boolean> {
    const otpKey = this.getOtpKey(email);
    const attemptsKey = this.getAttemptsKey(email);

    // Get stored OTP
    const storedOtp = await this.cacheManager.get<string>(otpKey);
    if (!storedOtp) {
      return false;
    }

    // Get current attempts
    const attempts = await this.cacheManager.get<number>(attemptsKey) || 0;
    if (attempts >= this.MAX_ATTEMPTS) {
      await this.cacheManager.del(otpKey);
      await this.cacheManager.del(attemptsKey);
      return false;
    }

    // Increment attempts
    await this.cacheManager.set(attemptsKey, attempts + 1, this.OTP_EXPIRY * 1000);

    // Verify OTP
    if (storedOtp !== otp) {
      return false;
    }

    // Clear OTP and attempts on successful verification
    await this.cacheManager.del(otpKey);
    await this.cacheManager.del(attemptsKey);

    return true;
  }

  async isOtpValid(email: string): Promise<boolean> {
    const otpKey = this.getOtpKey(email);
    const storedOtp = await this.cacheManager.get<string>(otpKey);
    return !!storedOtp;
  }
} 
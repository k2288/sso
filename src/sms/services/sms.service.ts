import { Injectable } from '@nestjs/common';
import { ISmsService } from '../interfaces/sms-service.interface';

@Injectable()
export class SmsService implements ISmsService {
    constructor(
    ) {}

    async sendOtp(mobile: string, otp: string): Promise<void> {
        // await this.smsirService.sendVerificationCode(mobile, otp);
    }
} 
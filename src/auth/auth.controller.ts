import { Controller, Post, Body, UseGuards, Request, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RequestOtpDto, VerifyOtpDto } from './dto/otp.dto';
import { HttpLoggingInterceptor } from 'src/interceptors/http-logging.interceptor';

@ApiTags('Authentication')
@Controller('auth')
@UseInterceptors(HttpLoggingInterceptor)
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new user' })
  @ApiBody({ type: RegisterDto })
  @ApiResponse({ 
    status: 201, 
    description: 'User successfully registered',
    schema: {
      properties: {
        id: { type: 'string' },
        email: { type: 'string' },
        name: { type: 'string' },
        createdAt: { type: 'string', format: 'date-time' },
        updatedAt: { type: 'string', format: 'date-time' }
      }
    }
  })
  async register(@Body() registerDto: RegisterDto) {
    const user = await this.authService.register(
      registerDto.email,
      registerDto.name,
      registerDto.password,
    );
    const { password: _, ...result } = user;
    return result;
  }

  @UseGuards(LocalAuthGuard)
  @Post('login')
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiBody({ type: LoginDto })
  @ApiResponse({ 
    status: 200, 
    description: 'Login successful',
    schema: {
      properties: {
        access_token: { type: 'string' }
      }
    }
  })
  async login(@Request() req) {
    return this.authService.login(req.user);
  }

  @Post('otp/request')
  @ApiOperation({ summary: 'Request OTP for login' })
  @ApiBody({ type: RequestOtpDto })
  @ApiResponse({ 
    status: 200, 
    description: 'OTP sent successfully'
  })
  async requestOtp(@Body() requestOtpDto: RequestOtpDto) {
    await this.authService.requestOtp(requestOtpDto.email);
    return { message: 'OTP sent successfully' };
  }

  @Post('otp/verify')
  @ApiOperation({ summary: 'Verify OTP and get access token' })
  @ApiBody({ type: VerifyOtpDto })
  @ApiResponse({ 
    status: 200, 
    description: 'OTP verified successfully',
    schema: {
      properties: {
        access_token: { type: 'string' }
      }
    }
  })
  async verifyOtp(@Body() verifyOtpDto: VerifyOtpDto) {
    return this.authService.verifyOtp(verifyOtpDto.email, verifyOtpDto.otp);
  }
} 
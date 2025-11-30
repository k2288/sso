import { Controller, Post, Body, UseGuards, Request, UseInterceptors, Res } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthService } from './auth.service';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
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
  async login(@Request() req, @Res({ passthrough: true }) res: Response) {
    const result = await this.authService.login(req.user);
    
    // Set cookie with access token
    const maxAge = process.env.COOKIE_MAX_AGE 
      ? parseInt(process.env.COOKIE_MAX_AGE, 10) 
      : 24 * 60 * 60 * 1000; // Default: 24 hours in milliseconds
    
    res.cookie('Authorization', `Bearer ${result.access_token}`, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge,
    });
    
    return result;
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

  @UseGuards(JwtAuthGuard)
  @Post('logout')
  @ApiOperation({ summary: 'Logout user and clear authentication cookie' })
  @ApiResponse({ 
    status: 200, 
    description: 'Logout successful',
    schema: {
      properties: {
        message: { type: 'string', example: 'Logout successful' }
      }
    }
  })
  async logout(@Res({ passthrough: true }) res: Response) {
    // Clear the Authorization cookie
    res.clearCookie('Authorization', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
    });
    
    return { message: 'Logout successful' };
  }
} 
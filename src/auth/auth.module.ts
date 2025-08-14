import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { BitrixModule } from '../bitrix/bitrix.module';

@Module({
  imports: [BitrixModule],
  controllers: [AuthController],
})
export class AuthModule {}

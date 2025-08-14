import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import configuration from './config/configuration';
import { AuthModule } from './auth/auth.module';
import { BitrixModule } from './bitrix/bitrix.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    HttpModule,
    AuthModule,
    BitrixModule,
  ],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { BitrixService } from './bitrix.service';
import { TokenService } from '../common/services/token.service';

@Module({
  imports: [HttpModule],
  providers: [BitrixService, TokenService],
  exports: [BitrixService, TokenService],
})
export class BitrixModule {}

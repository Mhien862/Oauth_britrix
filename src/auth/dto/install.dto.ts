import { IsString, IsNumber, IsOptional } from 'class-validator';
import { Transform } from 'class-transformer';

export class InstallDto {
  @IsString()
  code: string;

  @IsString()
  domain: string;

  @IsString()
  server_endpoint: string;

  @IsString()
  member_id: string;

  @IsString()
  scope: string;

  @Transform(({ value }) => parseInt(value))
  @IsNumber()
  user_id: number;

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  client_endpoint?: string;

  // Additional fields that Bitrix24 might send
  @IsOptional()
  @IsString()
  AUTH_ID?: string;

  @IsOptional()
  @IsString()
  AUTH_EXPIRES?: string;

  @IsOptional()
  @IsString()
  REFRESH_ID?: string;

  @IsOptional()
  @IsString()
  PLACEMENT?: string;

  @IsOptional()
  PLACEMENT_OPTIONS?: any;
}

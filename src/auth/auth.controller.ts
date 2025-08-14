import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  HttpException,
  HttpStatus,
  Logger,
  Query,
} from "@nestjs/common";
import { InstallDto } from "./dto/install.dto";
import { BitrixService } from "../bitrix/bitrix.service";
import { TokenService } from "../common/services/token.service";

@Controller("auth")
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private bitrixService: BitrixService,
    private tokenService: TokenService
  ) {}

  @Post("install")
  async install(@Body() body: any, @Query() query: any) {
    // Bitrix24 có thể gửi dữ liệu qua body hoặc query parameters
    const installData = { ...query, ...body };
    try {
      this.logger.log("Nhận được yêu cầu cài đặt từ Bitrix24");
      this.logger.debug("Dữ liệu query:", query);
      this.logger.debug("Dữ liệu body:", body);
      this.logger.debug("Dữ liệu đã merge:", installData);

      // Chuyển đổi format dữ liệu từ Bitrix24
      const mappedData = {
        code: installData.AUTH_ID,
        domain: installData.DOMAIN, // DOMAIN viết hoa
        server_endpoint: `https://${installData.DOMAIN}/rest/`, //endpoint
        member_id: installData.member_id,
        scope: "crm",
        user_id: 1,
        status: installData.status,
        client_endpoint: "",
        refresh_token: installData.REFRESH_ID,
        expires_in: parseInt(installData.AUTH_EXPIRES) || 3600,
      };

      // Kiểm tra các trường bắt buộc
      if (!mappedData.code || typeof mappedData.code !== "string") {
        throw new HttpException(
          "Thiếu hoặc sai AUTH_ID",
          HttpStatus.BAD_REQUEST
        );
      }
      if (!mappedData.domain || typeof mappedData.domain !== "string") {
        throw new HttpException(
          "Thiếu hoặc sai DOMAIN",
          HttpStatus.BAD_REQUEST
        );
      }
      if (!mappedData.member_id || typeof mappedData.member_id !== "string") {
        throw new HttpException(
          "Thiếu hoặc sai member_id",
          HttpStatus.BAD_REQUEST
        );
      }

      this.logger.log(
        `Đã xử lý yêu cầu cài đặt cho domain: ${mappedData.domain}`
      );

      // Với Local Applications, chúng ta lưu AUTH_ID trực tiếp làm access token
      const tokenData = {
        access_token: mappedData.code, // AUTH_ID chính là access token
        refresh_token: mappedData.refresh_token,
        expires_in: mappedData.expires_in,
        scope: mappedData.scope,
        domain: mappedData.domain,
        server_endpoint: mappedData.server_endpoint,
        status: mappedData.status || "installed",
        client_endpoint: mappedData.client_endpoint,
        member_id: mappedData.member_id,
        user_id: mappedData.user_id,
        expires_at: Date.now() + mappedData.expires_in * 1000,
        created_at: Date.now(),
        updated_at: Date.now(),
      };

      await this.tokenService.saveToken(tokenData);

      // Test kết nối bằng cách gọi API đơn giản
      await this.bitrixService.testConnection(mappedData.domain);

      return {
        success: true,
        message: "Cài đặt ứng dụng thành công",
        domain: mappedData.domain,
        user_id: mappedData.user_id,
        member_id: mappedData.member_id,
        scope: tokenData.scope,
      };
    } catch (error) {
      this.logger.error("Cài đặt thất bại:", error);

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        `Cài đặt thất bại: ${error.message}`,
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get("status/:domain")
  async getStatus(@Param("domain") domain: string) {
    try {
      const token = await this.tokenService.getToken(domain);

      if (!token) {
        throw new HttpException(
          `Không tìm thấy cài đặt cho domain: ${domain}`,
          HttpStatus.NOT_FOUND
        );
      }

      const isExpired = await this.tokenService.isTokenExpired(domain);

      return {
        domain: token.domain,
        member_id: token.member_id,
        user_id: token.user_id,
        scope: token.scope,
        status: token.status,
        is_expired: isExpired,
        created_at: new Date(token.created_at).toISOString(),
        updated_at: new Date(token.updated_at).toISOString(),
        expires_at: new Date(token.expires_at).toISOString(),
      };
    } catch (error) {
      this.logger.error(`Error getting status for domain ${domain}:`, error);

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        "Không thể lấy trạng thái cài đặt",
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get("test-connection/:domain")
  async testConnection(@Param("domain") domain: string) {
    try {
      const result = await this.bitrixService.testConnection(domain);

      return {
        success: true,
        message: "Kết nối thành công",
        domain,
        profile: result.result,
      };
    } catch (error) {
      this.logger.error(`Test kết nối thất bại cho domain ${domain}:`, error);

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        "Test kết nối thất bại",
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get("contacts/:domain")
  async getContacts(
    @Param("domain") domain: string,
    @Query("start") start?: number,
    @Query("limit") limit?: number
  ) {
    try {
      const params: any = {};

      if (start !== undefined) {
        params.start = Number(start);
      }

      if (limit !== undefined) {
        params.order = { ID: "ASC" };
        params.start = params.start || 0;
      }

      const result = await this.bitrixService.getContactList(domain, params);

      return {
        success: true,
        domain,
        total: result.total,
        contacts: result.result,
        next: result.next || null,
      };
    } catch (error) {
      this.logger.error(`Error getting contacts for domain ${domain}:`, error);

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        "Failed to get contacts",
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get("contacts/:domain/:contactId")
  async getContact(
    @Param("domain") domain: string,
    @Param("contactId") contactId: string
  ) {
    try {
      const contactIdNum = parseInt(contactId, 10);

      if (isNaN(contactIdNum)) {
        throw new HttpException("Invalid contact ID", HttpStatus.BAD_REQUEST);
      }

      const [contact, requisites] = await Promise.all([
        this.bitrixService.getContact(domain, contactIdNum),
        this.bitrixService.getContactRequisites(domain, contactIdNum),
      ]);

      return {
        success: true,
        domain,
        contact: contact.result,
        requisites: requisites.result,
      };
    } catch (error) {
      this.logger.error(
        `Error getting contact ${contactId} for domain ${domain}:`,
        error
      );

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        "Failed to get contact details",
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Post("refresh-token/:domain")
  async refreshToken(@Param("domain") domain: string) {
    try {
      const newToken = await this.bitrixService.refreshToken(domain);

      return {
        success: true,
        message: "Token refreshed successfully",
        domain,
        expires_at: new Date(newToken.expires_at).toISOString(),
      };
    } catch (error) {
      this.logger.error(`Error refreshing token for domain ${domain}:`, error);

      if (error instanceof HttpException) {
        throw error;
      }

      throw new HttpException(
        "Failed to refresh token",
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }
}

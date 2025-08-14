import { Injectable, Logger, HttpException, HttpStatus } from "@nestjs/common";
import { HttpService } from "@nestjs/axios";
import { ConfigService } from "@nestjs/config";
import { firstValueFrom, timeout, catchError } from "rxjs";
import { TokenService } from "../common/services/token.service";
import {
  TokenData,
  BitrixInstallData,
} from "../common/interfaces/token.interface";

@Injectable()
export class BitrixService {
  private readonly logger = new Logger(BitrixService.name);
  private readonly REQUEST_TIMEOUT = 30000;

  constructor(
    private httpService: HttpService,
    private configService: ConfigService,
    private tokenService: TokenService
  ) {}

  async exchangeCodeForToken(
    installData: BitrixInstallData
  ): Promise<TokenData> {
    const clientId = this.configService.get("bitrix24.clientId");
    const clientSecret = this.configService.get("bitrix24.clientSecret");

    if (!clientId || !clientSecret) {
      throw new HttpException(
        "Bitrix24 client credentials not configured",
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }

    const tokenUrl = `https://oauth.bitrix.info/oauth/token/`;

    const params = {
      grant_type: "authorization_code",
      client_id: clientId,
      client_secret: clientSecret,
      code: installData.code,
    };

    try {
      this.logger.log(
        `Exchanging code for token for domain: ${installData.domain}`
      );

      const response = await firstValueFrom(
        this.httpService.post(tokenUrl, null, { params }).pipe(
          timeout(this.REQUEST_TIMEOUT),
          catchError((error) => {
            this.logger.error(
              "Error exchanging code for token:",
              error.response?.data || error.message
            );
            throw new HttpException(
              `Failed to exchange code for token: ${
                error.response?.data?.error_description || error.message
              }`,
              HttpStatus.BAD_REQUEST
            );
          })
        )
      );

      const tokenData: TokenData = {
        access_token: response.data.access_token,
        refresh_token: response.data.refresh_token,
        expires_in: response.data.expires_in,
        scope: response.data.scope,
        domain: installData.domain,
        server_endpoint: installData.server_endpoint,
        status: installData.status || "installed",
        client_endpoint: installData.client_endpoint || "",
        member_id: installData.member_id,
        user_id: installData.user_id,
        expires_at: Date.now() + response.data.expires_in * 1000,
        created_at: Date.now(),
        updated_at: Date.now(),
      };

      await this.tokenService.saveToken(tokenData);
      this.logger.log(
        `Token successfully obtained and saved for domain: ${installData.domain}`
      );

      return tokenData;
    } catch (error) {
      this.logger.error("Failed to exchange code for token:", error);
      throw error;
    }
  }

  async refreshToken(domain: string): Promise<TokenData> {
    const existingToken = await this.tokenService.getToken(domain);
    if (!existingToken) {
      throw new HttpException(
        `No token found for domain: ${domain}`,
        HttpStatus.NOT_FOUND
      );
    }

    const clientId = this.configService.get("bitrix24.clientId");
    const clientSecret = this.configService.get("bitrix24.clientSecret");

    const tokenUrl = `https://oauth.bitrix.info/oauth/token/`;

    const params = {
      grant_type: "refresh_token",
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: existingToken.refresh_token,
    };

    try {
      this.logger.log(`Refreshing token for domain: ${domain}`);

      const response = await firstValueFrom(
        this.httpService.post(tokenUrl, null, { params }).pipe(
          timeout(this.REQUEST_TIMEOUT),
          catchError((error) => {
            this.logger.error(
              "Error refreshing token:",
              error.response?.data || error.message
            );
            throw new HttpException(
              `Failed to refresh token: ${
                error.response?.data?.error_description || error.message
              }`,
              HttpStatus.BAD_REQUEST
            );
          })
        )
      );

      const newTokenData: TokenData = {
        ...existingToken,
        access_token: response.data.access_token,
        refresh_token: response.data.refresh_token,
        expires_in: response.data.expires_in,
        expires_at: Date.now() + response.data.expires_in * 1000,
        updated_at: Date.now(),
      };

      await this.tokenService.saveToken(newTokenData);
      this.logger.log(`Token successfully refreshed for domain: ${domain}`);

      return newTokenData;
    } catch (error) {
      this.logger.error("Failed to refresh token:", error);

      await this.tokenService.deleteToken(domain);
      throw error;
    }
  }

  async ensureValidToken(domain: string): Promise<string> {
    const isExpired = await this.tokenService.isTokenExpired(domain);

    if (isExpired) {
      this.logger.log(`Token expired for domain: ${domain}, refreshing...`);
      const newToken = await this.refreshToken(domain);
      return newToken.access_token;
    }

    const token = await this.tokenService.getToken(domain);
    if (!token) {
      throw new HttpException(
        `No valid token found for domain: ${domain}`,
        HttpStatus.UNAUTHORIZED
      );
    }

    return token.access_token;
  }

  async callBitrixAPI(
    domain: string,
    method: string,
    payload: any = {},
    retryCount: number = 0
  ): Promise<any> {
    const maxRetries = 3;

    try {
      const accessToken = await this.ensureValidToken(domain);
      const token = await this.tokenService.getToken(domain);

      if (!token) {
        throw new HttpException(
          `No token found for domain: ${domain}`,
          HttpStatus.UNAUTHORIZED
        );
      }

      const apiUrl = `${token.server_endpoint}${method}`;

      const requestData = {
        ...payload,
        auth: accessToken,
      };

      this.logger.log(`Đang gọi Bitrix24 API: ${method} cho domain: ${domain}`);

      const response = await firstValueFrom(
        this.httpService.post(apiUrl, requestData).pipe(
          timeout(this.REQUEST_TIMEOUT),
          catchError((error) => {
            const status = error.response?.status;
            const data = error.response?.data;

            this.logger.error(`Lỗi Bitrix24 API cho ${method}:`, {
              status,
              data: data || error.message,
              domain,
            });

            // Handle  B24 errors
            if (
              status === 401 ||
              data?.error === "invalid_token" ||
              data?.error === "expired_token"
            ) {
              if (retryCount < maxRetries) {
                this.logger.log(
                  `Token không hợp lệ, thử lại API call (${
                    retryCount + 1
                  }/${maxRetries})`
                );
                return this.callBitrixAPI(
                  domain,
                  method,
                  payload,
                  retryCount + 1
                );
              }
              throw new HttpException(
                "Authentication failed",
                HttpStatus.UNAUTHORIZED
              );
            }

            if (status >= 500) {
              throw new HttpException(
                `Bitrix24 server error: ${
                  data?.error_description || error.message
                }`,
                HttpStatus.BAD_GATEWAY
              );
            }

            if (status >= 400) {
              throw new HttpException(
                `Bitrix24 client error: ${
                  data?.error_description || error.message
                }`,
                HttpStatus.BAD_REQUEST
              );
            }

            throw new HttpException(
              `Bitrix24 API error: ${error.message}`,
              HttpStatus.INTERNAL_SERVER_ERROR
            );
          })
        )
      );

      if (response.data.error) {
        this.logger.error(
          `Bitrix24 API returned error for ${method}:`,
          response.data
        );
        throw new HttpException(
          `Bitrix24 API error: ${
            response.data.error_description || response.data.error
          }`,
          HttpStatus.BAD_REQUEST
        );
      }

      this.logger.log(
        `Gọi Bitrix24 API thành công: ${method} cho domain: ${domain}`
      );
      return response.data;
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      // timeouts and connection errors
      if (error.code === "ENOTFOUND" || error.code === "ECONNREFUSED") {
        throw new HttpException(
          "Cannot connect to Bitrix24 API",
          HttpStatus.SERVICE_UNAVAILABLE
        );
      }

      if (error.name === "TimeoutError") {
        throw new HttpException(
          "Bitrix24 API request timeout",
          HttpStatus.REQUEST_TIMEOUT
        );
      }

      this.logger.error(
        `Unexpected error calling Bitrix24 API: ${method}`,
        error
      );
      throw new HttpException(
        "Internal server error",
        HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  async getContactList(domain: string, params: any = {}): Promise<any> {
    const defaultParams = {
      select: ["ID", "NAME", "LAST_NAME", "PHONE", "EMAIL", "WEB"],
      start: 0,
      ...params,
    };

    return this.callBitrixAPI(domain, "crm.contact.list", defaultParams);
  }

  async getContact(domain: string, contactId: number): Promise<any> {
    return this.callBitrixAPI(domain, "crm.contact.get", { id: contactId });
  }

  async getContactRequisites(domain: string, contactId: number): Promise<any> {
    return this.callBitrixAPI(domain, "crm.requisite.list", {
      filter: { ENTITY_TYPE_ID: 3, ENTITY_ID: contactId },
    });
  }

  async testConnection(domain: string): Promise<any> {
    return this.callBitrixAPI(domain, "profile");
  }
}

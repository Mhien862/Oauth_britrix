import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as sqlite3 from "sqlite3";
import { promisify } from "util";
import { TokenData } from "../interfaces/token.interface";

@Injectable()
export class TokenService implements OnModuleInit {
  private readonly logger = new Logger(TokenService.name);
  private db: sqlite3.Database;
  private dbRun: Function;
  private dbGet: Function;
  private dbAll: Function;

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    await this.initializeDatabase();
  }

  private async initializeDatabase(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.db = new sqlite3.Database("./tokens.db", (err) => {
        if (err) {
          this.logger.error("Lỗi khi mở database:", err);
          reject(err);
        } else {
          this.logger.log("Đã kết nối SQLite database");

          this.dbRun = promisify(this.db.run.bind(this.db));
          this.dbGet = promisify(this.db.get.bind(this.db));
          this.dbAll = promisify(this.db.all.bind(this.db));

          this.createTokensTable()
            .then(() => resolve())
            .catch(reject);
        }
      });
    });
  }

  private async createTokensTable(): Promise<void> {
    const sql = `
      CREATE TABLE IF NOT EXISTS tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        domain TEXT UNIQUE NOT NULL,
        access_token TEXT NOT NULL,
        refresh_token TEXT NOT NULL,
        expires_in INTEGER NOT NULL,
        scope TEXT NOT NULL,
        server_endpoint TEXT NOT NULL,
        status TEXT NOT NULL,
        client_endpoint TEXT NOT NULL,
        member_id TEXT NOT NULL,
        user_id INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )
    `;

    try {
      await this.dbRun(sql);
      this.logger.log("Bảng tokens đã được tạo hoặc đã tồn tại");
    } catch (error) {
      this.logger.error("Lỗi khi tạo bảng tokens:", error);
      throw error;
    }
  }

  async saveToken(tokenData: TokenData): Promise<void> {
    const now = Date.now();
    const expiresAt = now + tokenData.expires_in * 1000;

    const sql = `
      INSERT OR REPLACE INTO tokens (
        domain, access_token, refresh_token, expires_in, scope,
        server_endpoint, status, client_endpoint, member_id, user_id,
        expires_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;

    const params = [
      tokenData.domain,
      tokenData.access_token,
      tokenData.refresh_token,
      tokenData.expires_in,
      tokenData.scope,
      tokenData.server_endpoint,
      tokenData.status,
      tokenData.client_endpoint,
      tokenData.member_id,
      tokenData.user_id,
      expiresAt,
      tokenData.created_at || now,
      now,
    ];

    try {
      await this.dbRun(sql, params);
      this.logger.log(`Đã lưu token cho domain: ${tokenData.domain}`);
    } catch (error) {
      this.logger.error("Lỗi khi lưu token:", error);
      throw error;
    }
  }

  async getToken(domain: string): Promise<TokenData | null> {
    const sql = `SELECT * FROM tokens WHERE domain = ?`;

    try {
      const row = await this.dbGet(sql, [domain]);
      if (!row) {
        return null;
      }

      return {
        access_token: row.access_token,
        refresh_token: row.refresh_token,
        expires_in: row.expires_in,
        scope: row.scope,
        domain: row.domain,
        server_endpoint: row.server_endpoint,
        status: row.status,
        client_endpoint: row.client_endpoint,
        member_id: row.member_id,
        user_id: row.user_id,
        expires_at: row.expires_at,
        created_at: row.created_at,
        updated_at: row.updated_at,
      };
    } catch (error) {
      this.logger.error("Error getting token:", error);
      throw error;
    }
  }

  async isTokenExpired(domain: string): Promise<boolean> {
    const token = await this.getToken(domain);
    if (!token) {
      return true;
    }

    const now = Date.now();
    const bufferTime = 5 * 60 * 1000;
    return now >= token.expires_at - bufferTime;
  }

  async deleteToken(domain: string): Promise<void> {
    const sql = `DELETE FROM tokens WHERE domain = ?`;

    try {
      await this.dbRun(sql, [domain]);
      this.logger.log(`Token deleted for domain: ${domain}`);
    } catch (error) {
      this.logger.error("Error deleting token:", error);
      throw error;
    }
  }

  async getAllTokens(): Promise<TokenData[]> {
    const sql = `SELECT * FROM tokens`;

    try {
      const rows = await this.dbAll(sql);
      return rows.map((row) => ({
        access_token: row.access_token,
        refresh_token: row.refresh_token,
        expires_in: row.expires_in,
        scope: row.scope,
        domain: row.domain,
        server_endpoint: row.server_endpoint,
        status: row.status,
        client_endpoint: row.client_endpoint,
        member_id: row.member_id,
        user_id: row.user_id,
        expires_at: row.expires_at,
        created_at: row.created_at,
        updated_at: row.updated_at,
      }));
    } catch (error) {
      this.logger.error("Error getting all tokens:", error);
      throw error;
    }
  }
}

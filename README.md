# Tích Hợp OAuth Bitrix24 với NestJS

Dự án này xây dựng một REST API sử dụng Node.js và NestJS để tích hợp với Bitrix24 thông qua xác thực OAuth 2.0.

## Tính Năng

- Luồng xác thực OAuth 2.0 với Bitrix24
- Quản lý token với tự động làm mới
- Cơ sở dữ liệu SQLite để lưu trữ token an toàn
- Xử lý lỗi toàn diện
- Các endpoint REST API cho hoạt động CRM Bitrix24
- Quản lý liên hệ (danh sách, chi tiết, thông tin ngân hàng)

## Yêu Cầu

- Node.js 16.x hoặc cao hơn
- ngrok (cho phát triển local)
- Tài khoản Bitrix24 với ứng dụng OAuth đã cấu hình

## Cài Đặt

1. Clone repository:
```bash
git clone <repository-url>
cd oauth_britrix
```

2. Cài đặt dependencies:
```bash
npm install
```

3. Tạo file môi trường:
```bash
cp env.example .env
```

4. Cấu hình biến môi trường trong `.env`:
```env
CLIENT_ID=your_bitrix24_client_id
CLIENT_SECRET=your_bitrix24_client_secret
BITRIX24_DOMAIN=your_bitrix24_domain.bitrix24.com
PORT=3000
NODE_ENV=development
NGROK_URL=https://your-ngrok-domain.ngrok.io
```

## Setup ngrok

1. Download and install ngrok from https://ngrok.com/download
2. Start your application: `npm run start:dev`
3. In another terminal, start ngrok: `ngrok http 3000`
4. Update your `.env` file with the ngrok URL
5. Configure your Bitrix24 Local Application with the ngrok URL

## Usage

### Start the application
```bash
# Development mode
npm run start:dev

# Production build
npm run build
npm start
```

### API Endpoints

#### OAuth Installation
- `POST /auth/install` - Handle Bitrix24 app installation

#### Token Management
- `GET /auth/status/:domain` - Get installation status
- `POST /auth/refresh-token/:domain` - Manually refresh token

#### Testing
- `GET /auth/test-connection/:domain` - Test API connection

#### Contact Management
- `GET /auth/contacts/:domain` - Get contact list
- `GET /auth/contacts/:domain/:contactId` - Get contact details with requisites

### Example Usage

1. Install the app on Bitrix24 (this will call `/auth/install`)
2. Test connection:
```bash
curl http://localhost:3000/auth/test-connection/your-domain.bitrix24.com
```

3. Get contacts:
```bash
curl http://localhost:3000/auth/contacts/your-domain.bitrix24.com
```

## Architecture

### Modules
- **AuthModule**: Handles OAuth flow and authentication endpoints
- **BitrixModule**: Provides Bitrix24 API integration services
- **ConfigModule**: Manages environment configuration

### Services
- **TokenService**: Manages token storage and retrieval using SQLite
- **BitrixService**: Handles Bitrix24 API calls with automatic token refresh

### Key Features
- Automatic token refresh when expired
- Comprehensive error handling for network issues, timeouts, and API errors
- SQLite database for persistent token storage
- Validation using class-validator
- Structured logging for debugging

## Database

The application uses SQLite to store OAuth tokens securely. The database file (`tokens.db`) is created automatically when the application starts.

### Token Table Schema
- domain (unique)
- access_token
- refresh_token
- expires_in
- scope
- server_endpoint
- status
- client_endpoint
- member_id
- user_id
- expires_at (Unix timestamp)
- created_at (Unix timestamp)
- updated_at (Unix timestamp)

## Error Handling

The application includes comprehensive error handling for:
- Network timeouts and connection errors
- Invalid or expired tokens
- Bitrix24 API errors (4xx, 5xx)
- Database errors
- Validation errors

## Testing with Bitrix24

1. Create a Bitrix24 account
2. Create at least 3 contacts with complete information (Name, Address, Phone, Email, Website, Bank details)
3. Register a Local Application in Bitrix24 with your ngrok URL
4. Install the application to trigger the OAuth flow
5. Use the API endpoints to retrieve and manage contacts

## Development

The project uses TypeScript and follows NestJS best practices:
- Dependency injection
- Module-based architecture
- Decorator-based validation
- Structured error handling
- Environment-based configuration

## Logging

All operations are logged for debugging purposes:
- OAuth token exchange and refresh
- API calls to Bitrix24
- Database operations
- Error conditions

Logs are output to the console and can be redirected to files for production use.

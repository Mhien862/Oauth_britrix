export interface TokenData {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  scope: string;
  domain: string;
  server_endpoint: string;
  status: string;
  client_endpoint: string;
  member_id: string;
  user_id: number;
  expires_at: number; // Unix timestamp
  created_at: number; // Unix timestamp
  updated_at: number; // Unix timestamp
}

export interface BitrixInstallData {
  code: string;
  domain: string;
  server_endpoint: string;
  member_id: string;
  scope: string;
  user_id: number;
  status?: string;
  client_endpoint?: string;
}

export interface User {
  id: string;
  email: string;
  isAdmin: boolean;
  createdAt: string;
}

export interface License {
  id: string;
  serialKey: string;
  userId: string | null;
  maxDevices: number;
  expiresAt: string | null;
  isRevoked: boolean;
  createdAt: string;
  user?: User;
  activations?: Activation[];
}

export interface Activation {
  id: string;
  licenseId: string;
  hwid: string;
  ipAddress: string | null;
  lastHeartbeatAt: string | null;
  isActive: boolean;
  createdAt: string;
  license?: License;
}

export interface ApiError {
  error: string;
  message: string;
  statusCode: number;
}

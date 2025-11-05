// src/types/auth.ts

export interface SignupRequest {
  email: string;
  password: string;
  name?: string;
}

export interface SignupResponse {
  message: string;
  user: {
    id: string;
    email: string;
    name: string | null;
  };
}

export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
  updatedAt: Date;
  stats: {
    totalClients: number;
    totalInvoices: number;
    paidInvoices: number;
    totalRevenue: number;
  };
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  password: string;
  confirmPassword: string;
}
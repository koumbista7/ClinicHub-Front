import { Role } from './role.enums';

export interface User {
  _id?: string;
  id?: string;
  nom: string;
  prenom: string;
  email: string;
  role: Role;
  status?: string;
  authId?: string;
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
  mustChangePassword?: boolean;
  forcePasswordChange?: boolean;
  forcePasswordReset?: boolean;
  passwordExpired?: boolean;
  passwordNeedsReset?: boolean;
  defaultPassword?: boolean;
  changePasswordOnLogin?: boolean;
  resetToken?: string;
  token?: string;
}

export interface LoginPayload {
  email: string;
  motdepasse: string;
}

// RegisterPayload removed (registration disabled in frontend)
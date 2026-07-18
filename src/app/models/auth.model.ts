import { Role } from './role.enums';


export interface User {

  _id?: string;

  id?: string;

  nom: string;

  prenom: string;

  email: string;

  role: Role;

  authId?: string;

}



export interface Tokens {

  accessToken: string;

  refreshToken: string;

}



export interface LoginPayload {

  email: string;

  motdepasse: string;

}



export interface RegisterPayload {

  nom: string;

  prenom: string;

  email: string;

  role: Role;

}
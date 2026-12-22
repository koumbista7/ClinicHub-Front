
export interface User {
  _id?: string;
  nom: string;
  prenom: string;
  email: string;
  role: string;
  authId?: string;
  status:string;
}
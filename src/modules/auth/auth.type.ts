export type AuthUser= {
  id: string;
  name: string;
  email: string;
  work: string | null;
  imageUrl: string | null;
  phoneNumber: string | null;
  createdAt: Date;
}
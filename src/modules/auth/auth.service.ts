import * as argon2 from "argon2";
import { AppError } from "../../lib/app-error.js";
import { prisma } from "../../lib/prisma.js";
import type { LoginInput, RegisterInput } from "./auth.schema.js";

// - Register akun
// - Login
// - Logout
// - Mendapatkan current user
// - Password disimpan dalam bentuk hash
// - Authentication middleware

// - Register akun
export async function registerUser(input: RegisterInput) {
    // cari user berdasarkan email
    const existingUser = await prisma.user.findUnique({
      where: {
        email: input.email,
      },
    })
    // kalau udah ada email terdaftar => error
    if(existingUser){
      throw new AppError(
        409,
        "EMAIL_ALREADY_EXISTS",
        "Email is already registered",
      )
    }
    // hash password
    const passwordHash = await argon2.hash(input.password);
    // Buat user
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        work: input.work ?? null,
        phoneNumber: input.phoneNumber ?? null,
      },
      select: {
        id: true, 
        name: true,
        email: true,
        work: true,
        imageUrl: true,
        phoneNumber: true,
        createdAt: true,
      }
    })
  // return user
  return user;

}



// - Login User 
export async function loginUser(input: LoginInput) {
  // Mencari email user yang login
  const existingUser = await prisma.user.findUnique({
    where: {
      email: input.email,
    }
  })
  // user tidak ada?
  if(!existingUser){
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Email or password is incorrect",
    )
  }
  // verify password dengan Argon2
  const passwordMatches = await argon2.verify(
    existingUser.passwordHash,
    input.password
  )
  // password salah?
  if(!passwordMatches){
    throw new AppError(
      401,
      "INVALID_CREDENTIALS",
      "Email or password is incorrect",
    )
  }
  // return safe user
  return{
    id: existingUser.id,
    name: existingUser.name,
    email: existingUser.email,
    work: existingUser.work,
    imageUrl: existingUser.imageUrl,
    phoneNumber: existingUser.phoneNumber,
    createdAt: existingUser.createdAt,
  };
}


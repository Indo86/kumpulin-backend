import { createHash, randomBytes } from "node:crypto";
import {prisma} from "../../lib/prisma.js"

// membuat function untuk hash token
function hashSessionToken(token: string){
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string){
  const token = randomBytes(32).toString("hex")

  const tokenHash = hashSessionToken(token)

  const expiresAt = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000
  )

  await prisma.session.create({
    data: {
      userId,
      tokenHash,
      expiresAt,
    },
  })

  return {
    token,
    expiresAt
  }
  
}


export async function getSessionUser(token: string){
  const tokenHash = hashSessionToken(token)

  const session = await prisma.session.findUnique({
    where:{
      tokenHash,
    },
    select: {
      id: true,
      expiresAt: true,

      user: {
        select: {
          id: true,
          name: true,
          email: true,
          work: true,
          imageUrl: true,
          phoneNumber: true,
          createdAt: true,
        },
      },
    },
  });

  if(!session){
    return null;
  }

  if(session.expiresAt <= new Date()){
    await prisma.session.delete({
       where: {
        id: session.id,
      },
    })

    return null;
  }

  return session.user;
}

export async function deleteSession(token:string) {
  const tokenHash = hashSessionToken(token)
  
  await prisma.session.deleteMany(
    {
      where:{
        tokenHash,
      }
    }
  )
}

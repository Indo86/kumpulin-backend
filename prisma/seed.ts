import { prisma } from "../src/lib/prisma.js";

const categories = [
  {
    name: "Technology",
    slug: "technology",
  },
  {
    name: "Education",
    slug: "education",
  },
  {
    name: "Business",
    slug: "business",
  },
  {
    name: "Community",
    slug: "community",
  },
  {
    name: "Arts & Culture",
    slug: "arts-culture",
  },
];

const tags = [
  {
    name: "Web Development",
    slug: "web-development",
  },
  {
    name: "Frontend",
    slug: "frontend",
  },
  {
    name: "Backend",
    slug: "backend",
  },
  {
    name: "React",
    slug: "react",
  },
  {
    name: "TypeScript",
    slug: "typescript",
  },
  {
    name: "Networking",
    slug: "networking",
  },
  {
    name: "Workshop",
    slug: "workshop",
  },
  {
    name: "Beginner",
    slug: "beginner",
  },
];

async function main(): Promise<void> {
  for (const category of categories) {
    await prisma.category.upsert({
      where: {
        slug: category.slug,
      },
      update: {
        name: category.name,
      },
      create: category,
    });
  }

  for (const tag of tags) {
    await prisma.tag.upsert({
      where: {
        slug: tag.slug,
      },
      update: {
        name: tag.name,
      },
      create: tag,
    });
  }

  console.log("Seed completed");
}

main()
  .catch((error: unknown) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
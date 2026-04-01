const prisma = require("../config/prisma");

async function main() {
  const constituencies = await prisma.constituency.findMany({
    select: {
      id: true,
      name: true,
      code: true,
    },
    orderBy: { id: "asc" },
  });

  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      constituencyId: true,
    },
    orderBy: { id: "asc" },
  });

  console.log("Constituencies:", JSON.stringify(constituencies, null, 2));
  console.log("Users:", JSON.stringify(users, null, 2));
}

main()
  .catch((error) => {
    console.error("Debug failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

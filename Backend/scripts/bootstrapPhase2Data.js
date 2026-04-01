const prisma = require("../config/prisma");

async function main() {
  const constituency = await prisma.constituency.upsert({
    where: { code: "CEN-001" },
    update: {},
    create: {
      name: "Central Constituency",
      code: "CEN-001",
    },
  });

  const party = await prisma.party.upsert({
    where: { symbol: "SUN" },
    update: {},
    create: {
      name: "Sun Party",
      symbol: "SUN",
    },
  });

  console.log("Bootstrap ready");
  console.log("constituencyId:", constituency.id);
  console.log("partyId:", party.id);
}

main()
  .catch((error) => {
    console.error("Bootstrap failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

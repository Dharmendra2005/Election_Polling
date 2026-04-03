const http = require("http");

const app = require("./app");
const prisma = require("./config/prisma");
const { pingRateLimitStore } = require("./services/rateLimitService");
const { checkKafkaConnection } = require("./services/kafkaProducer");

const port = process.env.PORT || 3000;
const server = http.createServer(app);

const verifyInfrastructureConnections = async () => {
  console.log("Checking PostgreSQL connection...");
  await prisma.$queryRaw`SELECT 1`;
  console.log("PostgreSQL connected");

  console.log("Checking Redis connection...");
  const redisPing = await pingRateLimitStore();
  console.log(`Redis connected (PING=${redisPing})`);

  console.log("Checking Kafka connection...");
  const kafkaInfo = await checkKafkaConnection();
  console.log(
    `Kafka connected (clientId=${kafkaInfo.clientId}, brokers=${kafkaInfo.brokers.join(",")})`,
  );
};

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(
      `Port ${port} is already in use. Change PORT in .env or stop the running process.`,
    );
    process.exit(1);
  }
  throw error;
});

verifyInfrastructureConnections()
  .then(() => {
    server.listen(port, () => {
      console.log(`Server is running on port ${port}`);
    });
  })
  .catch((error) => {
    console.error("[Startup] Infrastructure check failed:", error.message);
    process.exit(1);
  });

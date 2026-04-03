require("dotenv").config();

const { Kafka } = require("kafkajs");
const prisma = require("../config/prisma");
const {
  connectVoteCache,
  pingVoteCache,
  setLatestVoteCount,
  closeVoteCache,
} = require("../services/voteCacheService");
const {
  startRealtimeGateway,
  emitVoteUpdate,
  closeRealtimeGateway,
} = require("../services/realtimeGateway");

const brokers = (process.env.KAFKA_BROKERS || "localhost:9092")
  .split(",")
  .map((broker) => broker.trim())
  .filter(Boolean);

const submissionsTopic =
  process.env.KAFKA_VOTE_SUBMISSIONS_TOPIC ||
  process.env.KAFKA_RESULTS_TOPIC ||
  "vote-submissions";
const correctionsTopic =
  process.env.KAFKA_VOTE_CORRECTIONS_TOPIC || "vote-corrections";
const consumerGroupId =
  process.env.KAFKA_CONSUMER_GROUP_ID || "election-vote-processor-v1";

const kafka = new Kafka({
  clientId: process.env.KAFKA_CLIENT_ID || "election-vote-processor",
  brokers,
});

const consumer = kafka.consumer({ groupId: consumerGroupId });

const parseMessage = (message) => {
  const raw = message?.value?.toString();
  if (!raw) {
    throw new Error("Empty Kafka message payload");
  }

  return JSON.parse(raw);
};

const validateSubmission = (data) => {
  if (
    !Number.isInteger(data?.constituencyId) ||
    !Number.isInteger(data?.partyId) ||
    !Number.isInteger(data?.votes) ||
    !Number.isInteger(data?.batchNumber) ||
    !Number.isInteger(data?.submittedById)
  ) {
    throw new Error("Invalid RESULT_SUBMITTED event data");
  }
};

const validateCorrection = (data) => {
  const hasDirectVoteBatchId = Number.isInteger(data?.voteBatchId);
  const hasLookupTuple =
    Number.isInteger(data?.constituencyId) &&
    Number.isInteger(data?.partyId) &&
    Number.isInteger(data?.batchNumber);

  if (!hasDirectVoteBatchId && !hasLookupTuple) {
    throw new Error(
      "Invalid correction event: provide voteBatchId or (constituencyId, partyId, batchNumber)",
    );
  }

  if (!Number.isInteger(data?.correctedVotes)) {
    throw new Error(
      "Invalid correction event: correctedVotes must be an integer",
    );
  }

  if (!Number.isInteger(data?.correctedById)) {
    throw new Error(
      "Invalid correction event: correctedById must be an integer",
    );
  }

  if (!data?.reason || typeof data.reason !== "string") {
    throw new Error("Invalid correction event: reason is required");
  }
};

const processSubmission = async (event) => {
  const data = event.data || {};
  validateSubmission(data);

  const voteBatch = await prisma.$transaction(async (tx) => {
    const createdOrUpdated = await tx.voteBatch.upsert({
      where: {
        constituencyId_partyId_batchNumber: {
          constituencyId: data.constituencyId,
          partyId: data.partyId,
          batchNumber: data.batchNumber,
        },
      },
      update: {
        votes: data.votes,
        remarks: data.remarks || null,
      },
      create: {
        constituencyId: data.constituencyId,
        partyId: data.partyId,
        votes: data.votes,
        batchNumber: data.batchNumber,
        remarks: data.remarks || null,
        submittedById: data.submittedById,
      },
    });

    return createdOrUpdated;
  });

  await setLatestVoteCount({
    constituencyId: voteBatch.constituencyId,
    partyId: voteBatch.partyId,
    votes: voteBatch.votes,
  });

  emitVoteUpdate({
    type: "submission_processed",
    eventId: event.eventId || null,
    constituencyId: voteBatch.constituencyId,
    partyId: voteBatch.partyId,
    batchNumber: voteBatch.batchNumber,
    votes: voteBatch.votes,
    processedAt: new Date().toISOString(),
  });
};

const resolveVoteBatchForCorrection = async (tx, data) => {
  if (Number.isInteger(data.voteBatchId)) {
    const voteBatch = await tx.voteBatch.findUnique({
      where: { id: data.voteBatchId },
    });

    if (!voteBatch) {
      throw new Error(`VoteBatch not found for id ${data.voteBatchId}`);
    }

    return voteBatch;
  }

  const voteBatch = await tx.voteBatch.findUnique({
    where: {
      constituencyId_partyId_batchNumber: {
        constituencyId: data.constituencyId,
        partyId: data.partyId,
        batchNumber: data.batchNumber,
      },
    },
  });

  if (!voteBatch) {
    throw new Error("VoteBatch not found for correction lookup tuple");
  }

  return voteBatch;
};

const processCorrection = async (event) => {
  const data = event.data || {};
  validateCorrection(data);

  const correctedVoteBatch = await prisma.$transaction(async (tx) => {
    const voteBatch = await resolveVoteBatchForCorrection(tx, data);

    const correctionExists = event.eventId
      ? await tx.resultCorrection.findFirst({
          where: {
            voteBatchId: voteBatch.id,
            correctedById: data.correctedById,
            reason: data.reason,
            correctedVotes: data.correctedVotes,
          },
          select: { id: true },
        })
      : null;

    if (!correctionExists) {
      await tx.resultCorrection.create({
        data: {
          voteBatchId: voteBatch.id,
          constituencyId: voteBatch.constituencyId,
          partyId: voteBatch.partyId,
          previousVotes: voteBatch.votes,
          correctedVotes: data.correctedVotes,
          reason: data.reason,
          correctedById: data.correctedById,
        },
      });
    }

    return tx.voteBatch.update({
      where: { id: voteBatch.id },
      data: {
        votes: data.correctedVotes,
      },
    });
  });

  await setLatestVoteCount({
    constituencyId: correctedVoteBatch.constituencyId,
    partyId: correctedVoteBatch.partyId,
    votes: correctedVoteBatch.votes,
  });

  emitVoteUpdate({
    type: "correction_processed",
    eventId: event.eventId || null,
    voteBatchId: correctedVoteBatch.id,
    constituencyId: correctedVoteBatch.constituencyId,
    partyId: correctedVoteBatch.partyId,
    batchNumber: correctedVoteBatch.batchNumber,
    votes: correctedVoteBatch.votes,
    processedAt: new Date().toISOString(),
  });
};

const processKafkaEvent = async (topic, message) => {
  const event = parseMessage(message);

  if (topic === submissionsTopic) {
    await processSubmission(event);
    return;
  }

  if (topic === correctionsTopic) {
    await processCorrection(event);
    return;
  }

  throw new Error(`Unsupported topic: ${topic}`);
};

const verifyInfrastructureConnections = async () => {
  console.log("[Startup] Checking PostgreSQL connection...");
  await prisma.$queryRaw`SELECT 1`;
  console.log("[Startup] PostgreSQL connected");

  console.log("[Startup] Checking Redis connection...");
  const redisPing = await pingVoteCache();
  console.log(`[Startup] Redis connected (PING=${redisPing})`);

  console.log("[Startup] Checking Kafka connection...");
  await consumer.connect();
  console.log("[Startup] Kafka connected");
};

const start = async () => {
  await startRealtimeGateway();
  await verifyInfrastructureConnections();

  await consumer.subscribe({ topic: submissionsTopic, fromBeginning: false });
  await consumer.subscribe({ topic: correctionsTopic, fromBeginning: false });

  console.log(
    `Vote Processing Engine is running. Topics: ${submissionsTopic}, ${correctionsTopic}`,
  );

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      try {
        await processKafkaEvent(topic, message);
      } catch (error) {
        console.error(
          "Vote processing failed:",
          JSON.stringify(
            {
              topic,
              partition,
              offset: message.offset,
              key: message.key?.toString() || null,
              error: error.message,
            },
            null,
            2,
          ),
        );

        // Throwing allows Kafka consumer retry semantics to kick in.
        throw error;
      }
    },
  });
};

const shutdown = async (signal) => {
  console.log(`Received ${signal}. Shutting down Vote Processing Engine...`);

  try {
    await consumer.disconnect();
  } catch (error) {
    console.error("Failed to disconnect Kafka consumer:", error.message);
  }

  try {
    await closeVoteCache();
  } catch (error) {
    console.error("Failed to close Redis vote cache client:", error.message);
  }

  try {
    await closeRealtimeGateway();
  } catch (error) {
    console.error("Failed to close Socket.IO gateway:", error.message);
  }

  try {
    await prisma.$disconnect();
  } catch (error) {
    console.error("Failed to disconnect Prisma client:", error.message);
  }

  process.exit(0);
};

process.on("SIGINT", () => {
  shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  shutdown("SIGTERM");
});

start().catch(async (error) => {
  console.error("Vote Processing Engine startup failed:", error);

  try {
    await consumer.disconnect();
  } catch {
    // ignore cleanup errors
  }

  try {
    await closeVoteCache();
  } catch {
    // ignore cleanup errors
  }

  try {
    await closeRealtimeGateway();
  } catch {
    // ignore cleanup errors
  }

  await prisma.$disconnect();
  process.exit(1);
});

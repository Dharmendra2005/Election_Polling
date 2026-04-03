const { randomUUID } = require("crypto");
const { checkAndConsumeRateLimit } = require("../services/rateLimitService");
const {
  publishResultSubmission,
  publishVoteCorrection,
} = require("../services/kafkaProducer");

const isPositiveInteger = (value) => Number.isInteger(value) && value > 0;

module.exports.submitResult = async (req, res) => {
  try {
    const { constituencyId, partyId, votes, batchNumber, remarks } = req.body;
    const submittedById = req.user?.userId;

    if (!submittedById) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (
      !isPositiveInteger(constituencyId) ||
      !isPositiveInteger(partyId) ||
      !isPositiveInteger(votes) ||
      !isPositiveInteger(batchNumber)
    ) {
      return res.status(400).json({
        message:
          "Invalid input. constituencyId, partyId, votes, and batchNumber must be positive integers.",
      });
    }

    const rateLimitKey = `${submittedById}:${req.ip}`;
    const rateLimitState = await checkAndConsumeRateLimit(rateLimitKey);

    if (!rateLimitState.allowed) {
      return res.status(429).json({
        message: "Rate limit exceeded. Please try again later.",
        retryAfterSeconds: rateLimitState.retryAfter,
      });
    }

    const eventPayload = {
      eventId: randomUUID(),
      eventType: "RESULT_SUBMITTED",
      submittedAt: new Date().toISOString(),
      data: {
        constituencyId,
        partyId,
        votes,
        batchNumber,
        remarks: remarks || null,
        submittedById,
      },
    };

    await publishResultSubmission(eventPayload);

    return res.status(202).json({
      message: "Result submission accepted.",
      eventId: eventPayload.eventId,
    });
  } catch (error) {
    console.error("Result submit error:", error);

    if (
      error.code === "REDIS_UNAVAILABLE" ||
      error.code === "REDIS_RATE_LIMIT_FAILED"
    ) {
      return res.status(503).json({
        message: "Result service unavailable: Redis is not reachable",
      });
    }

    if (
      error.code === "KAFKA_UNAVAILABLE" ||
      error.code === "KAFKA_PUBLISH_FAILED"
    ) {
      return res.status(503).json({
        message: "Result service unavailable: Kafka is not reachable",
      });
    }

    return res.status(503).json({
      message: "Unable to process submission right now.",
    });
  }
};

module.exports.submitCorrection = async (req, res) => {
  try {
    const {
      voteBatchId,
      constituencyId,
      partyId,
      batchNumber,
      correctedVotes,
      reason,
    } = req.body;
    const correctedById = req.user?.userId;

    if (!correctedById) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const hasVoteBatchId = isPositiveInteger(voteBatchId);
    const hasLookupTuple =
      isPositiveInteger(constituencyId) &&
      isPositiveInteger(partyId) &&
      isPositiveInteger(batchNumber);

    if (!hasVoteBatchId && !hasLookupTuple) {
      return res.status(400).json({
        message:
          "Provide voteBatchId or (constituencyId, partyId, batchNumber)",
      });
    }

    if (!isPositiveInteger(correctedVotes) || !String(reason || "").trim()) {
      return res.status(400).json({
        message: "correctedVotes must be positive and reason is required",
      });
    }

    const eventPayload = {
      eventId: randomUUID(),
      eventType: "RESULT_CORRECTION_SUBMITTED",
      submittedAt: new Date().toISOString(),
      data: {
        voteBatchId: hasVoteBatchId ? Number(voteBatchId) : undefined,
        constituencyId: hasLookupTuple ? Number(constituencyId) : undefined,
        partyId: hasLookupTuple ? Number(partyId) : undefined,
        batchNumber: hasLookupTuple ? Number(batchNumber) : undefined,
        correctedVotes: Number(correctedVotes),
        reason: String(reason).trim(),
        correctedById,
      },
    };

    await publishVoteCorrection(eventPayload);

    return res.status(202).json({
      message: "Vote correction accepted.",
      eventId: eventPayload.eventId,
    });
  } catch (error) {
    console.error("Result correction submit error:", error);

    if (
      error.code === "KAFKA_UNAVAILABLE" ||
      error.code === "KAFKA_PUBLISH_FAILED"
    ) {
      return res.status(503).json({
        message: "Result service unavailable: Kafka is not reachable",
      });
    }

    return res.status(503).json({
      message: "Unable to process correction right now.",
    });
  }
};

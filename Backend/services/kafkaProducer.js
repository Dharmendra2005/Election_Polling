const { Kafka } = require("kafkajs");

const brokers = (process.env.KAFKA_BROKERS || "localhost:9092")
  .split(",")
  .map((broker) => broker.trim())
  .filter(Boolean);

const clientId = process.env.KAFKA_CLIENT_ID || "election-results-api";
const submissionsTopic =
  process.env.KAFKA_VOTE_SUBMISSIONS_TOPIC ||
  process.env.KAFKA_RESULTS_TOPIC ||
  "vote-submissions";
const correctionsTopic =
  process.env.KAFKA_VOTE_CORRECTIONS_TOPIC || "vote-corrections";

const kafka = new Kafka({ clientId, brokers });
const producer = kafka.producer();

let isConnected = false;

const connectProducer = async () => {
  if (isConnected) {
    return;
  }

  try {
    await producer.connect();
    isConnected = true;
  } catch (error) {
    const wrappedError = new Error("Kafka is unavailable");
    wrappedError.code = "KAFKA_UNAVAILABLE";
    wrappedError.cause = error;
    throw wrappedError;
  }
};

const publishToTopic = async (topic, payload) => {
  try {
    await connectProducer();

    await producer.send({
      topic,
      messages: [
        {
          key: String(payload.eventId),
          value: JSON.stringify(payload),
        },
      ],
    });
  } catch (error) {
    if (error.code === "KAFKA_UNAVAILABLE") {
      throw error;
    }

    const wrappedError = new Error("Kafka publish failed");
    wrappedError.code = "KAFKA_PUBLISH_FAILED";
    wrappedError.cause = error;
    throw wrappedError;
  }
};

const publishResultSubmission = async (payload) => {
  await publishToTopic(submissionsTopic, payload);
};

const publishVoteCorrection = async (payload) => {
  await publishToTopic(correctionsTopic, payload);
};

const checkKafkaConnection = async () => {
  await connectProducer();
  return {
    brokers,
    clientId,
  };
};

module.exports = {
  publishResultSubmission,
  publishVoteCorrection,
  checkKafkaConnection,
};

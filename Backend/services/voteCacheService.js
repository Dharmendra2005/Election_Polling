const { createClient } = require("redis");

const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";

const redisClient = createClient({
  url: redisUrl,
});

let isConnected = false;

redisClient.on("error", (error) => {
  console.error("Vote cache Redis error:", error.message);
});

const connectVoteCache = async () => {
  if (isConnected) {
    return;
  }

  try {
    await redisClient.connect();
    isConnected = true;
  } catch (error) {
    const wrappedError = new Error("Redis is unavailable");
    wrappedError.code = "REDIS_UNAVAILABLE";
    wrappedError.cause = error;
    throw wrappedError;
  }
};

const voteCountKey = (constituencyId, partyId) =>
  `results:latest:constituency:${constituencyId}:party:${partyId}`;

const totalByConstituencyKey = (constituencyId) =>
  `results:latest:constituency:${constituencyId}:totals`;

const setLatestVoteCount = async ({ constituencyId, partyId, votes }) => {
  await connectVoteCache();

  const key = voteCountKey(constituencyId, partyId);
  const totalsKey = totalByConstituencyKey(constituencyId);

  await redisClient.set(key, String(votes));
  await redisClient.hSet(totalsKey, String(partyId), String(votes));
};

const pingVoteCache = async () => {
  await connectVoteCache();
  return redisClient.ping();
};

const closeVoteCache = async () => {
  if (!isConnected) {
    return;
  }

  await redisClient.quit();
  isConnected = false;
};

module.exports = {
  connectVoteCache,
  setLatestVoteCount,
  pingVoteCache,
  closeVoteCache,
};

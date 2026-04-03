const http = require("http");
const { Server } = require("socket.io");

const wsPort = Number(process.env.WS_PORT || 4001);
const corsOrigin = process.env.SOCKET_IO_CORS_ORIGIN || "*";

let httpServer;
let io;

const startRealtimeGateway = async () => {
  if (io) {
    return io;
  }

  httpServer = http.createServer();
  io = new Server(httpServer, {
    cors: {
      origin: corsOrigin,
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    console.log(`Socket client connected: ${socket.id}`);

    socket.on("disconnect", () => {
      console.log(`Socket client disconnected: ${socket.id}`);
    });
  });

  await new Promise((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(wsPort, () => {
      resolve();
    });
  });

  console.log(`Socket.IO gateway is listening on port ${wsPort}`);
  return io;
};

const emitVoteUpdate = (payload) => {
  if (!io) {
    return;
  }

  io.emit("vote:update", payload);
};

const closeRealtimeGateway = async () => {
  if (!io || !httpServer) {
    return;
  }

  await new Promise((resolve) => {
    io.close(() => {
      httpServer.close(() => {
        resolve();
      });
    });
  });

  io = null;
  httpServer = null;
};

module.exports = {
  startRealtimeGateway,
  emitVoteUpdate,
  closeRealtimeGateway,
};

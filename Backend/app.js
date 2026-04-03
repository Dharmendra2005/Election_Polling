const dotenv = require("dotenv");
dotenv.config();
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const app = express();

const userRouter = require("./routes/userRouter");
const resultRouter = require("./routes/resultRouter");

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  cors({
    origin: process.env.CORS_ORIGIN || true,
    credentials: true,
  }),
);
app.use(cookieParser());

app.get("/", (req, res) => {
  res.send("hello Deependra Kumar How are you Are you hungry");
});

app.use("/api/auth", userRouter);
app.use("/results", resultRouter);

module.exports = app;

const dotenv = require("dotenv");
dotenv.config();  
const express = require('express');
const app = express();

const userRouter = require('./routes/userRouter');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));


app.get("/", (req, res) => {
  res.send("hello Deependra Kumar How are you Are you hungry");
});


app.use("/api/auth", userRouter);


module.exports = app;

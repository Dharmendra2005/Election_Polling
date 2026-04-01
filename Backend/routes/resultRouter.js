const express = require("express");
const authMiddleware = require("../middlewares/authMiddleware");
const resultController = require("../controllers/resultController");

const router = express.Router();

router.post("/submit", authMiddleware.authUser, resultController.submitResult);

module.exports = router;

const express = require("express");
const authMiddleware = require("../middlewares/authMiddleware");
const resultController = require("../controllers/resultController");

const router = express.Router();

router.post("/submit", authMiddleware.authUser, resultController.submitResult);
router.post(
  "/correct",
  authMiddleware.authUser,
  resultController.submitCorrection,
);

module.exports = router;

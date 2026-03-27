const express = require("express");
const userController = require("../controllers/userController");
const authMiddleware = require("../middlewares/authMiddleware");

const router = express.Router();

router.post("/register", userController.register);
router.post("/login", userController.login);

router.get("/logout", authMiddleware.authUser, userController.logout);

router.get("/profile", authMiddleware.authUser, userController.profile);

module.exports = router;
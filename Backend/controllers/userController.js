// controllers/authController.js
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const prisma = require("../config/prisma");

module.exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const constituencyId = Number(req.body?.constituencyId);

    if (!name || !email || !password || !Number.isInteger(constituencyId)) {
      return res.status(400).json({
        message:
          "name, email, password and constituencyId (integer) are required",
      });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const constituency = await prisma.constituency.findUnique({
      where: { id: constituencyId },
      select: { id: true },
    });

    if (!constituency) {
      return res.status(400).json({ message: "Invalid constituencyId" });
    }

    const existingOfficer = await prisma.user.findUnique({
      where: { constituencyId },
      select: { id: true },
    });

    if (existingOfficer) {
      return res.status(409).json({
        message: "This constituency already has an assigned officer",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await prisma.user.create({
      data: { name, email, password: hashedPassword, constituencyId },
      select: {
        id: true,
        name: true,
        email: true,
        constituencyId: true,
        createdAt: true,
      },
    });

    return res.status(201).json({ message: "User created", user });
  } catch (error) {
    if (error.code === "P2002") {
      return res.status(409).json({
        message: "This constituency already has an assigned officer",
      });
    }

    if (error.code === "P2003") {
      return res.status(400).json({
        message: "Invalid constituencyId",
      });
    }

    console.error("Register error:", error);
    return res.status(500).json({
      message: "Failed to register user",
      reason: error?.message || "Unknown error",
    });
  }
};

module.exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) return res.status(400).json({ message: "User not found" });

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch)
      return res.status(400).json({ message: "Invalid credentials" });

    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET, {
      expiresIn: "1d",
    });

    return res.json({ message: "Logged in successfully", token });
  } catch (error) {
    console.error("Login error:", error.message);
    return res.status(500).json({ message: "Failed to login" });
  }
};

module.exports.profile = async (req, res) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    return res.status(200).json({ user });
  } catch (error) {
    console.error("Profile fetch error:", error.message);
    return res.status(500).json({ message: "Failed to fetch profile" });
  }
};

module.exports.logout = async (req, res) => {
  const token = req.cookies?.token || req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  if (req.cookies?.token) {
    res.clearCookie("token");
  }

  res.status(200).json({ message: "logged out" });
};

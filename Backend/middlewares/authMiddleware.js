const jwt = require("jsonwebtoken");

const extractToken = (authHeader, cookieToken) => {
  let token = "";

  if (typeof authHeader === "string" && authHeader.trim()) {
    const normalized = authHeader.trim();
    if (/^bearer\s+/i.test(normalized)) {
      token = normalized.replace(/^bearer\s+/i, "").trim();
    } else {
      token = normalized;
    }
  } else if (typeof cookieToken === "string") {
    token = cookieToken.trim();
  }

  // Handle common copy/paste issues like quoted tokens in Postman env vars.
  token = token.replace(/^['"]+|['"]+$/g, "").trim();
  return token;
};

module.exports.authUser = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = extractToken(authHeader, req.cookies?.token);

  if (!token) {
    return res.status(401).json({
      message: "Unauthorized: missing token",
    });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const normalizedUserId = decoded?.userId || decoded?.id || decoded?.sub;
    if (!normalizedUserId) {
      return res.status(401).json({
        message: "Unauthorized: token payload missing user id",
      });
    }

    req.user = {
      ...decoded,
      userId: Number(normalizedUserId),
    };
    next();
  } catch (error) {
    const jwtReason =
      error?.name === "TokenExpiredError"
        ? "token expired"
        : error?.name === "JsonWebTokenError"
          ? error.message
          : "invalid token";

    res.status(401).json({ message: `Unauthorized: ${jwtReason}` });
  }
};

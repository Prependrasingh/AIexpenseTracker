import jwt from "jsonwebtoken";

export const protect = (req, res, next) => {
  const authorization = req.get("authorization") || "";
  const match = /^Bearer\s+(\S+)$/i.exec(authorization);
  if (!match) return res.status(401).json({ message: "Authentication required" });
  if (!process.env.JWT_SECRET) return res.status(503).json({ message: "Authentication service not configured" });
  try {
    const decoded = jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ["HS256"] });
    if (!Number.isSafeInteger(Number(decoded.userId)) || Number(decoded.userId) <= 0) throw new Error("Invalid identity");
    req.userId = Number(decoded.userId);
    next();
  } catch {
    return res.status(401).json({ message: "Invalid or expired session" });
  }
};

export default protect;

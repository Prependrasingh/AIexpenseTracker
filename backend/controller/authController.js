import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";
import User from "../models/User.js";
import Category from "../models/Category.js";
import defaultCategories from "../utilities/defaultCategories.js";

const GOOGLE_TOKEN_INFO_URL = "https://oauth2.googleapis.com/tokeninfo";

dotenv.config();

const signToken = (userId) => jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });

const createDefaultCategories = async (userId) => {
  const categories = defaultCategories.map((cat) => ({
    user: userId,
    name: cat.name,
    type: cat.type,
    icon: cat.icon,
    color: cat.color,
    isDefault: true,
  }));

  await Category.insertMany(categories, { ordered: false }).catch((error) => {
    if (error.code !== 11000) throw error;
  });
};

const normalizeUser = (user) => ({
  id: user._id,
  name: user.username,
  email: user.email,
  currency: user.currency,
  authProvider: user.authProvider,
  picture: user.avatarUrl,
  createdAt: user.createdAt,
});

const verifyGoogleCredential = async (credential) => {
  const params = new URLSearchParams({ id_token: credential });
  const response = await fetch(`${GOOGLE_TOKEN_INFO_URL}?${params.toString()}`);

  if (!response.ok) throw new Error("Google credential could not be verified");

  const payload = await response.json();
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) throw new Error("GOOGLE_CLIENT_ID is not configured");
  if (payload.aud !== clientId) throw new Error("Google credential audience is invalid");
  if (!payload.email || payload.email_verified !== "true") throw new Error("Google account email is not verified");

  return payload;
};

export const register = async (req, res) => {
  const { name, email, password, currency = "RUPEES" } = req.body;

  if (!name || !email || !password) return res.status(400).json({ message: "Name, email and password are required" });
  if (password.length < 6) return res.status(400).json({ message: "Password must be at least 6 characters long" });

  try {
    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) return res.status(400).json({ message: "User already exists" });

    const user = await User.create({
      username: name,
      email,
      passwordHash: await bcrypt.hash(password, 10),
      currency,
      authProvider: "local",
    });

    await createDefaultCategories(user._id);

    res.status(201).json({ user: normalizeUser(user), token: signToken(user._id) });
  } catch (error) {
    console.error("Register Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) return res.status(400).json({ message: "Email and password are required" });

  try {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(400).json({ message: "Invalid credentials" });
    if (!user.passwordHash) return res.status(400).json({ message: "Please continue with Google for this account" });

    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) return res.status(400).json({ message: "Invalid credentials" });

    res.json({ user: normalizeUser(user), token: signToken(user._id) });
  } catch (error) {
    console.error("Login Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const googleAuth = async (req, res) => {
  const { credential, currency = "RUPEES" } = req.body;

  if (!credential) return res.status(400).json({ message: "Google credential is required" });

  try {
    const googleUser = await verifyGoogleCredential(credential);
    let user = await User.findOne({ $or: [{ email: googleUser.email.toLowerCase() }, { googleId: googleUser.sub }] });

    if (!user) {
      user = await User.create({
        username: googleUser.name || googleUser.email,
        email: googleUser.email,
        googleId: googleUser.sub,
        currency,
        authProvider: "google",
        avatarUrl: googleUser.picture,
      });
      await createDefaultCategories(user._id);
    } else {
      user.googleId ||= googleUser.sub;
      user.avatarUrl = googleUser.picture || user.avatarUrl;
      if (user.authProvider !== "local") user.authProvider = "google";
      await user.save();
    }

    res.json({ user: normalizeUser(user), token: signToken(user._id) });
  } catch (error) {
    console.error("Google Auth Error:", error);
    res.status(401).json({ message: error.message || "Google authentication failed" });
  }
};

export const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    res.json(normalizeUser(user));
  } catch (error) {
    console.error("Get Me Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import pool from "../db.js";
import dotenv from "dotenv";
import defaultCategories from "../utilities/defaultCategories.js";

const GOOGLE_TOKEN_INFO_URL = "https://oauth2.googleapis.com/tokeninfo";

dotenv.config();

const signToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
};

const createDefaultCategories = async (client, userId) => {
  for (const cat of defaultCategories) {
    await client.query(
      `INSERT INTO categories
        (user_id, name, type, icon, color, is_default)
        VALUES ($1, $2, $3, $4, $5, true)
        ON CONFLICT (user_id, name, type) DO NOTHING`,
      [userId, cat.name, cat.type, cat.icon, cat.color]
    );
  }
};

const normalizeUser = (user) => ({
  id: user.id,
  name: user.username,
  email: user.email,
  currency: user.currency,
  authProvider: user.auth_provider,
  picture: user.avatar_url,
  createdAt: user.created_at,
});

const verifyGoogleCredential = async (credential) => {
  const params = new URLSearchParams({ id_token: credential });
  const response = await fetch(`${GOOGLE_TOKEN_INFO_URL}?${params.toString()}`);

  if (!response.ok) {
    throw new Error("Google credential could not be verified");
  }

  const payload = await response.json();
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    throw new Error("GOOGLE_CLIENT_ID is not configured");
  }

  if (payload.aud !== clientId) {
    throw new Error("Google credential audience is invalid");
  }

  if (!payload.email || payload.email_verified !== "true") {
    throw new Error("Google account email is not verified");
  }

  return payload;
};

export const register = async (req, res) => {
  const { name, email, password, currency = "RUPEES" } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: "Name, email and password are required" });
  }

  if (password.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters long" });
  }

  const client = await pool.connect();

  try {
    const existing = await client.query("SELECT id FROM users WHERE email = $1", [email]);

    if (existing.rows.length > 0) {
      return res.status(400).json({ message: "User already exists" });
    }

    await client.query("BEGIN");

    const hashedPassword = await bcrypt.hash(password, 10);

    const userResult = await client.query(
      `INSERT INTO users (username, email, password_hash, currency, auth_provider)
       VALUES ($1, $2, $3, $4, 'local')
       RETURNING id, username, email, currency, auth_provider, avatar_url, created_at`,
      [name, email, hashedPassword, currency]
    );

    const user = userResult.rows[0];
    await createDefaultCategories(client, user.id);
    await client.query("COMMIT");

    res.status(201).json({ user: normalizeUser(user), token: signToken(user.id) });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Register Error:", error);
    res.status(500).json({ message: "Server Error" });
  } finally {
    client.release();
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required" });
  }

  try {
    const result = await pool.query(
      `SELECT id, username, email, password_hash, currency, auth_provider, avatar_url, created_at
       FROM users
       WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const user = result.rows[0];

    if (!user.password_hash) {
      return res.status(400).json({ message: "Please continue with Google for this account" });
    }

    const match = await bcrypt.compare(password, user.password_hash);

    if (!match) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    res.json({ user: normalizeUser(user), token: signToken(user.id) });
  } catch (error) {
    console.error("Login Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const googleAuth = async (req, res) => {
  const { credential, currency = "RUPEES" } = req.body;

  if (!credential) {
    return res.status(400).json({ message: "Google credential is required" });
  }

  const client = await pool.connect();

  try {
    const googleUser = await verifyGoogleCredential(credential);

    await client.query("BEGIN");

    let userResult = await client.query(
      `SELECT id, username, email, currency, auth_provider, avatar_url, created_at
       FROM users
       WHERE email = $1 OR google_id = $2
       LIMIT 1`,
      [googleUser.email, googleUser.sub]
    );

    if (userResult.rows.length === 0) {
      userResult = await client.query(
        `INSERT INTO users (username, email, google_id, currency, auth_provider, avatar_url)
         VALUES ($1, $2, $3, $4, 'google', $5)
         RETURNING id, username, email, currency, auth_provider, avatar_url, created_at`,
        [googleUser.name || googleUser.email, googleUser.email, googleUser.sub, currency, googleUser.picture]
      );

      await createDefaultCategories(client, userResult.rows[0].id);
    } else {
      userResult = await client.query(
        `UPDATE users
         SET google_id = COALESCE(google_id, $2),
             avatar_url = COALESCE($3, avatar_url),
             auth_provider = CASE WHEN auth_provider = 'local' THEN 'local' ELSE 'google' END
         WHERE id = $1
         RETURNING id, username, email, currency, auth_provider, avatar_url, created_at`,
        [userResult.rows[0].id, googleUser.sub, googleUser.picture]
      );
    }

    await client.query("COMMIT");

    const user = userResult.rows[0];
    res.json({ user: normalizeUser(user), token: signToken(user.id) });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Google Auth Error:", error);
    res.status(401).json({ message: error.message || "Google authentication failed" });
  } finally {
    client.release();
  }
};

export const getMe = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, username, email, currency, auth_provider, avatar_url, created_at
       FROM users
       WHERE id = $1`,
      [req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json(normalizeUser(result.rows[0]));
  } catch (error) {
    console.error("Get Me Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

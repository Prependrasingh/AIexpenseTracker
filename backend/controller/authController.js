import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import pool from "../db.js";
import dotenv from "dotenv";
import defaultCategories from "../utilities/defaultCategories.js";

dotenv.config();

const signToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );
};

export const register = async (req, res) => {
  const { name, email, password, currency = "RUPEES" } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({
      message: "Name, email and password are required",
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      message: "Password must be at least 6 characters long",
    });
  }

  const client = await pool.connect();

  try {
    const existing = await client.query(
      "SELECT id FROM users WHERE email = $1",
      [email]
    );

    if (existing.rows.length > 0) {
      return res.status(400).json({
        message: "User already exists",
      });
    }

    await client.query("BEGIN");

    const hashedPassword = await bcrypt.hash(password, 10);

    const userResult = await client.query(
      `INSERT INTO users (username, email, password_hash, currency)
       VALUES ($1, $2, $3, $4)
       RETURNING id, username, email, currency, created_at`,
      [name, email, hashedPassword, currency]
    );

    const user = userResult.rows[0];

    for (const cat of defaultCategories) {
        console.log("Inserting:", cat.name);
      await client.query(
        `INSERT INTO categories
        (user_id, name, type, icon, color, is_default)
        VALUES ($1, $2, $3, $4, $5, true)`,
        [user.id, cat.name, cat.type, cat.icon, cat.color]
      );
    }

    await client.query("COMMIT");

    const token = signToken(user.id);

    res.status(201).json({
      user,
      token,
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Register Error:", error);

    res.status(500).json({
      message: "Server Error",
    });

  } finally {
    client.release();
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      message: "Email and password are required",
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, username, email, password_hash, currency
       FROM users
       WHERE email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({
        message: "Invalid credentials",
      });
    }

    const user = result.rows[0];

    const match = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!match) {
      return res.status(400).json({
        message: "Invalid credentials",
      });
    }

    const token = signToken(user.id);

    res.json({
      user: {
        id: user.id,
        name: user.username,
        email: user.email,
        currency: user.currency,
      },
      token,
    });

  } catch (error) {
    console.error("Login Error:", error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};

export const getMe = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id,
              username,
              email,
              currency,
              created_at
       FROM users
       WHERE id = $1`,
      [req.userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    res.json(result.rows[0]);

  } catch (error) {
    console.error("Get Me Error:", error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};
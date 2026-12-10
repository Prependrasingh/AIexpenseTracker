import pool from "../db.js";

// Get all categories of logged-in user
export const getCategories = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, type, icon, color, is_default
       FROM categories
       WHERE user_id = $1
       ORDER BY type, name`,
      [req.userId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error("Error fetching categories:", error);
    res.status(500).json({
      message: "Server Error",
    });
  }
};

// Create category
export const createCategory = async (req, res) => {
  const { name, type, icon, color } = req.body;

  if (!name || !type) {
    return res.status(400).json({
      message: "Name and type are required",
    });
  }

  if (!["income", "expense"].includes(type)) {
    return res.status(400).json({
      message: "Type must be either 'income' or 'expense'",
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO categories
      (user_id, name, type, icon, color, is_default)
      VALUES ($1, $2, $3, $4, $5, false)
      RETURNING *`,
      [
        req.userId,
        name,
        type,
        icon || null,
        color || null,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error("Error creating category:", error);

    if (error.code === "23505") {
      return res.status(400).json({
        message: "Category already exists",
      });
    }

    res.status(500).json({
      message: "Server Error",
    });
  }
};

// Update category
export const updateCategory = async (req, res) => {
  const { id } = req.params;
  const { name, icon, color } = req.body;

  try {
    const result = await pool.query(
      `UPDATE categories
       SET
         name = COALESCE($1, name),
         icon = COALESCE($2, icon),
         color = COALESCE($3, color)
       WHERE id = $4
       AND user_id = $5
       RETURNING *`,
      [
        name,
        icon,
        color,
        id,
        req.userId,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Category not found",
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Error updating category:", error);
    res.status(500).json({
      message: "Server Error",
    });
  }
};

// Delete category
export const deleteCategory = async (req, res) => {
  const { id } = req.params;

  try {
    const dependents = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM transactions WHERE category_id = $1 AND user_id = $2) AS transactions,
        (SELECT COUNT(*) FROM budgets WHERE category_id = $1 AND user_id = $2) AS budgets`,
      [id, req.userId]
    );
    if (Number(dependents.rows[0].transactions) > 0 || Number(dependents.rows[0].budgets) > 0) {
      return res.status(409).json({
        message: "Cannot delete a category used by transactions or budgets. Reassign or delete those records first."
      });
    }
    const result = await pool.query(
      `DELETE FROM categories
       WHERE id = $1
       AND user_id = $2
       RETURNING *`,
      [id, req.userId]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: "Category not found",
      });
    }

    res.status(200).json({
      message: "Category deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting category:", error);
    res.status(500).json({
      message: "Server Error",
    });
  }
};
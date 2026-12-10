import pool from "../db.js";
import { analyzeBudgetList } from "../utilities/gemini.js";

// =======================
// Get All Budgets
// =======================
export const getBudget = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
          b.id,
          b.category_id,
          b.amount,
          b.period,
          b.start_date,
          b.end_date,
          c.name AS category_name,
          c.icon AS category_icon,
          c.color AS category_color,
          COALESCE(SUM(t.amount), 0) AS spent
      FROM budgets b
      JOIN categories c
        ON c.id = b.category_id
      LEFT JOIN transactions t
        ON t.category_id = b.category_id
       AND t.user_id = b.user_id
       AND t.type = 'expense'
       AND t.transaction_date BETWEEN b.start_date AND b.end_date
      WHERE b.user_id = $1
      GROUP BY
        b.id,
        b.category_id,
        b.amount,
        b.period,
        b.start_date,
        b.end_date,
        c.name,
        c.icon,
        c.color
      ORDER BY c.name`,
      [req.userId],
    );

    res.json(result.rows);
  } catch (error) {
    console.error("getBudget Error:", error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};

// =======================
// Create Budget
// =======================
export const createBudget = async (req, res) => {
  // console.log(req.body);
  const { categoryId, amount, period = "monthly", startDate } = req.body;

  if (!categoryId || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
    return res.status(400).json({
      message: "Category and amount are required",
    });
  }

  if (!["monthly", "weekly"].includes(period)) {
    return res.status(400).json({
      message: "Period must be monthly or weekly",
    });
  }

  try {
    const category = await pool.query("SELECT id FROM categories WHERE id = $1 AND user_id = $2 AND type = 'expense'", [categoryId, req.userId]);
    if (!category.rowCount) return res.status(400).json({message: "Invalid expense category"});
    if (startDate && !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return res.status(400).json({message: "Invalid start date"});
    const today = new Date();

    const monthStart = `${today.getFullYear()}-${String(
      today.getMonth() + 1,
    ).padStart(2, "0")}-01`;

    const effectiveStart = startDate || monthStart;

    const start = new Date(effectiveStart);
    let end = new Date(start);

    if (period === "weekly") {
      end.setDate(end.getDate() + 6);
    } else {
      end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0));
    }

    const endDate = end.toISOString().split("T")[0];

    const result = await pool.query(
      `INSERT INTO budgets
      (
        user_id,
        category_id,
        amount,
        period,
        start_date,
        end_date
      )
      VALUES ($1,$2,$3,$4,$5,$6)
      RETURNING *`,
      [req.userId, categoryId, amount, period, effectiveStart, endDate],
    );

    res.status(201).json({
      budget: result.rows[0],
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(400).json({
        message: "Budget already exists for this category and period",
      });
    }

    console.error("createBudget Error:", error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};

// =======================
// Update Budget
// =======================
export const updateBudget = async (req, res) => {
  const { id } = req.params;
  const { amount, period } = req.body;

  try {
    if (amount != null && (!Number.isFinite(Number(amount)) || Number(amount) <= 0)) return res.status(400).json({message: "Budget must be positive"});
    if (period != null && !["weekly", "monthly"].includes(period)) return res.status(400).json({message: "Invalid period"});
    const result = await pool.query(
      `UPDATE budgets
       SET
          amount = COALESCE($1, amount),
          period = COALESCE($2, period)
       WHERE
          id = $3
       AND
          user_id = $4
       RETURNING *`,
      [amount, period, id, req.userId],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Budget not found",
      });
    }

    res.json({
      budget: result.rows[0],
    });
  } catch (error) {
    console.error("updateBudget Error:", error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};

// =======================
// Delete Budget
// =======================
export const deleteBudget = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `DELETE FROM budgets
       WHERE id = $1
       AND user_id = $2
       RETURNING id`,
      [id, req.userId],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        message: "Budget not found",
      });
    }

    res.json({
      message: "Budget deleted successfully",
    });
  } catch (error) {
    console.error("deleteBudget Error:", error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};

export const getBudgets = async (req, res) => {
  try {
    const result = await pool.query(
      `
            SELECT 
                  b.id,
                  b.category_id,
                  b.amount,
                  b.period,
                  b.start_date,
                  c.name AS category_name,
                  c.icon AS category_icon,
                  c.color AS category_color,
                  COALESCE(SUM(t.amount ) , 0) AS spent 
                  FROM budgets b
                  JOIN categories c ON c.id = b.category_id
                  LEFT JOIN transactions t
                  ON t.category_id = b.category_id
                  AND t.user_id = b.user_id
                  AND t.type = 'expense'
                  AND (
                  (b.period = 'monthly' AND t.transaction_date >= date_trunc('month' , CURRENT_DATE))
                  OR (b.period = 'weekly' AND t.transaction_date >= date_trunc('week' , CURRENT_DATE))
                  )

                  WHERE b.user_id = $1
                  GROUP BY
b.id,
b.category_id,
b.amount,
b.period,
b.start_date,
c.name,
c.icon,
c.color
                  ORDER BY c.name
            `,
      [req.userId],
    );

    if (result.rows.length === 0) {
      return res.json({ analyses: [] });
    }

    const userRes = await pool.query(
      `SELECT currency FROM users WHERE id = $1`,
      [req.userId],
    );
    const currency = userRes.rows[0]?.currency || "RUPEES";

    const data = await analyzeBudgetList({
      budgets: result.rows,
      currency,
    });
    res.json(data);
  } catch (error) {
    console.error("getBudgets Error", error);
    res.status(500).json({ message: error.message || "sever error" });
  }
};

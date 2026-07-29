import pool from "../db.js";

// =======================================
// Dashboard Summary
// =======================================
export const getSummary = async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT

      -- Income This Month
      COALESCE(
        SUM(
          CASE
            WHEN type = 'income'
            AND DATE_TRUNC('month', transaction_date) = DATE_TRUNC('month', CURRENT_DATE)
            THEN amount
            ELSE 0
          END
        ),0
      ) AS income_this_month,

      -- Expense This Month
      COALESCE(
        SUM(
          CASE
            WHEN type = 'expense'
            AND DATE_TRUNC('month', transaction_date) = DATE_TRUNC('month', CURRENT_DATE)
            THEN amount
            ELSE 0
          END
        ),0
      ) AS expense_this_month,

      -- Income Last Month
      COALESCE(
        SUM(
          CASE
            WHEN type = 'income'
            AND DATE_TRUNC('month', transaction_date) =
                DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month')
            THEN amount
            ELSE 0
          END
        ),0
      ) AS income_last_month,

      -- Expense Last Month
      COALESCE(
        SUM(
          CASE
            WHEN type = 'expense'
            AND DATE_TRUNC('month', transaction_date) =
                DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month')
            THEN amount
            ELSE 0
          END
        ),0
      ) AS expense_last_month,

      -- Total Income
      COALESCE(
        SUM(
          CASE
            WHEN type = 'income'
            THEN amount
            ELSE 0
          END
        ),0
      ) AS total_income,

      -- Total Expense
      COALESCE(
        SUM(
          CASE
            WHEN type = 'expense'
            THEN amount
            ELSE 0
          END
        ),0
      ) AS total_expense,

      COUNT(*) AS total_transactions

      FROM transactions
      WHERE user_id = $1
      `,
      [req.userId],
    );

    const summary = result.rows[0];

    summary.balance =
      Number(summary.total_income) - Number(summary.total_expense);

    summary.balance_this_month =
      Number(summary.income_this_month) - Number(summary.expense_this_month);

    summary.balance_last_month =
      Number(summary.income_last_month) - Number(summary.expense_last_month);

    res.status(200).json(summary);
  } catch (error) {
    console.error("getSummary Error:", error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};

// =======================================
// Category Breakdown
// =======================================
export const getcategoryBreakdown = async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        c.id,
        c.name,
        c.icon,
        c.color,

        COALESCE(SUM(t.amount),0) AS total_spent,

        COUNT(t.id) AS total_transactions

      FROM categories c

      LEFT JOIN transactions t
      ON t.category_id = c.id
      AND t.user_id = c.user_id
      AND t.type = 'expense'

      WHERE c.user_id = $1

      GROUP BY
      c.id,
      c.name,
      c.icon,
      c.color

      ORDER BY total_spent DESC
      `,
      [req.userId],
    );

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("getCategoryBreakdown Error:", error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};

// =======================================
// Monthly Trend
// =======================================
export const getMontlyTrend = async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT

      DATE_TRUNC('month', transaction_date) AS month,

      COALESCE(
        SUM(
          CASE
            WHEN type='income'
            THEN amount
            ELSE 0
          END
        ),0
      ) AS income,

      COALESCE(
        SUM(
          CASE
            WHEN type='expense'
            THEN amount
            ELSE 0
          END
        ),0
      ) AS expense

      FROM transactions

      WHERE user_id = $1

      GROUP BY DATE_TRUNC('month', transaction_date)

      ORDER BY DATE_TRUNC('month', transaction_date)
      `,
      [req.userId],
    );

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("getMonthlyTrend Error:", error);

    res.status(500).json({
      message: "Server Error",
    });
  }
};

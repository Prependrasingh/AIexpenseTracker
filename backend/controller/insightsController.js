import pool from "../db.js";
import {
  generateMonthlyInsights,
  generateBudgetAlert,
  generateSavingTips, // ✅ Fix 6: was imported correctly but called as generateSavingsTips in controller
} from "../utilities/gemini.js";



// ── Get user's preferred currency ─────────────────────────────────────────────
const getUserCurrency = async (userId) => {
  const result = await pool.query(
    // ✅ Fix 1: "currecny" → "currency", "usrs" → "users"
    "SELECT currency FROM users WHERE id = $1",
    [userId],
  );
  return result.rows[0]?.currency || "RUPEES";
};

// ── Get stored insights ───────────────────────────────────────────────────────
export const getInsights = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT * FROM ai_insights WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.userId],
    );
    // ✅ Fix 2: was missing res.json() — response was never sent
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("GetInsights Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

// ── Build Monthly Insights ────────────────────────────────────────────────────
const buildMonthlyInsights = async (userId) => {
  const data = await pool.query(
    `
    WITH current_month AS (
      SELECT
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
      FROM transactions
      WHERE user_id = $1
        AND transaction_date >= date_trunc('month', CURRENT_DATE)
    ),

    breakdown AS (
      SELECT
        c.name AS category,
        SUM(t.amount) AS amount
      FROM transactions t
      JOIN categories c ON c.id = t.category_id
      WHERE
        t.user_id = $1
        AND t.type = 'expense'
        AND t.transaction_date >= date_trunc('month', CURRENT_DATE)
      GROUP BY c.name
      ORDER BY amount DESC
    ),

    trend AS (
      SELECT
        to_char(date_trunc('month', transaction_date), 'YYYY-MM') AS month,
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) AS income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) AS expense
      FROM transactions
      WHERE
        user_id = $1
        AND transaction_date >= date_trunc('month', CURRENT_DATE) - INTERVAL '3 months'
      GROUP BY 1
      ORDER BY 1
    )

    SELECT
      (SELECT income FROM current_month) AS income,
      (SELECT expense FROM current_month) AS expense,
      (SELECT COALESCE(json_agg(breakdown), '[]'::json) FROM breakdown) AS breakdown,
      (SELECT COALESCE(json_agg(trend), '[]'::json) FROM trend) AS trend;
    `,
    [userId],
  );

  const row = data.rows[0];
  const totalIncome = parseFloat(row.income || 0);
  const totalExpense = parseFloat(row.expense || 0);
  const savingsRate =
    totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;

  const currency = await getUserCurrency(userId);

  const content = await generateMonthlyInsights({
    totalIncome,
    totalExpense,
    savingsRate,
    expenseBreakdown: (row.breakdown || []).map((b) => ({
      category: b.category,
      amount: parseFloat(b.amount),
    })),
    previousMonths: (row.trend || []).map((t) => ({
      month: t.month,
      income: parseFloat(t.income),
      expense: parseFloat(t.expense),
    })),
    currency,
  });

  const now = new Date();
  const periodStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  const periodEnd = now.toISOString().split("T")[0];

  return { content, periodStart, periodEnd };
};

// ── Build Savings Tips ────────────────────────────────────────────────────────
const buildSavingsTips = async (userId) => {
  const top = await pool.query(
    `
    SELECT c.name AS category, SUM(t.amount) AS amount, COUNT(t.id) AS count
    FROM transactions t
    JOIN categories c ON c.id = t.category_id
    WHERE t.user_id = $1
      AND t.type = 'expense'
      AND t.transaction_date >= CURRENT_DATE - INTERVAL '30 days'
    GROUP BY c.name
    ORDER BY amount DESC
    LIMIT 5
    `,
    [userId],
  );

  const incomeResult = await pool.query(
    `
    SELECT COALESCE(SUM(amount), 0) AS income
    FROM transactions
    WHERE user_id = $1
      AND type = 'income'
      AND transaction_date >= CURRENT_DATE - INTERVAL '30 days'
    `,
    [userId],
  );

  const currency = await getUserCurrency(userId);

  const content = await generateSavingTips({
    topCategories: top.rows.map((r) => ({
      category: r.category,
      amount: parseFloat(r.amount),
      transactionCount: parseInt(r.count, 10),
    })),
    monthlyIncome: parseFloat(incomeResult.rows[0].income),
    currency,
  });

  return { content, periodStart: new Date().toISOString().slice(0,10), periodEnd: new Date().toISOString().slice(0,10) };
};

// ── Build Budget Alert ────────────────────────────────────────────────────────
const buildBudgetAlert = async (userId, categoryId) => {
  if (!categoryId) {
    const err = new Error("category id is required for budget_alert");
    err.status = 400;
    throw err;
  }

  const budgetRow = await pool.query(
    `
    SELECT b.*, c.name AS category_name,
      COALESCE((
        SELECT SUM(amount) FROM transactions
        WHERE user_id = b.user_id
          AND category_id = b.category_id
          AND type = 'expense'
          AND transaction_date >= date_trunc('month', CURRENT_DATE)
      ), 0) AS spent
    FROM budgets b
    -- ✅ Fix 4: "categroies" → "categories"
    JOIN categories c ON c.id = b.category_id
    WHERE b.user_id = $1 AND b.category_id = $2
    `,
    [userId, categoryId],
  );

  if (budgetRow.rows.length === 0) {
    const err = new Error("Budget not found for category");
    err.status = 404;
    throw err;
  }

  const b = budgetRow.rows[0];
  const now = new Date();
  const dayIntoPeriod = now.getDate();
  const totalPeriodDays = new Date(
    now.getFullYear(),
    now.getMonth() + 1,
    0,
  ).getDate();

  const currency = await getUserCurrency(userId);

  const content = await generateBudgetAlert({
    categoryName: b.category_name,
    budgetAmount: parseFloat(b.amount),
    spentAmount: parseFloat(b.spent),
    dayIntoPeriod,
    totalPeriodDays,
    currency,
  });

  return { content, periodStart: new Date().toISOString().slice(0,10), periodEnd: new Date().toISOString().slice(0,10) };
};

// ── Generate Insights (main route handler) ────────────────────────────────────
export const generateInsights = async (req, res) => {
  const { type, categoryId } = req.body;

  if (!type) {
    return res.status(400).json({ message: "Insights type is required" });
  }

  try {
    let result;

    if (type === "monthly_summary") {
      result = await buildMonthlyInsights(req.userId);
    } else if (type === "savings_tips") {
      result = await buildSavingsTips(req.userId);
    } else if (type === "budget_alert") {
      result = await buildBudgetAlert(req.userId, categoryId);
    } else {
      return res.status(400).json({ message: "Unknown insight type" });
    }

    const inserted = await pool.query(
      `
      INSERT INTO ai_insights (user_id, insight_type, period_start_date, period_end_date, content_json)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
      `,
      [req.userId, type, result.periodStart, result.periodEnd, result.content],
    );

    res.status(201).json(inserted.rows[0]);
  } catch (error) {
    console.error("GenerateInsights Error:", error);
    res
      .status(error.status || 500)
      .json({ message: error.message || "Server error" });
  }
};
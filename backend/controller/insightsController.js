import AiInsight from "../models/AiInsight.js";
import Budget from "../models/Budget.js";
import Transaction from "../models/Transaction.js";
import User from "../models/User.js";
import { generateMonthlyInsights, generateBudgetAlert, generateSavingTips } from "../utilities/gemini.js";

const getUserCurrency = async (userId) => {
  const user = await User.findById(userId).select("currency");
  return user?.currency || "RUPEES";
};

const firstDayOfMonth = () => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
};

export const getInsights = async (req, res) => {
  try {
    const insights = await AiInsight.find({ user: req.userId }).sort({ createdAt: -1 }).limit(50);
    res.status(200).json(insights.map((item) => ({ id: item._id, insight_type: item.insightType, period_start_date: item.periodStartDate, period_end_date: item.periodEndDate, content_json: item.contentJson, created_at: item.createdAt })));
  } catch (error) {
    console.error("GetInsights Error:", error);
    res.status(500).json({ message: "Server error" });
  }
};

const buildMonthlyInsights = async (userId) => {
  const start = firstDayOfMonth();
  const trendStart = new Date(start);
  trendStart.setMonth(trendStart.getMonth() - 3);
  const transactions = await Transaction.find({ user: userId, transactionDate: { $gte: trendStart } }).populate("category");
  const current = transactions.filter((item) => item.transactionDate >= start);
  const totalIncome = current.filter((item) => item.type === "income").reduce((sum, item) => sum + item.amount, 0);
  const totalExpense = current.filter((item) => item.type === "expense").reduce((sum, item) => sum + item.amount, 0);
  const breakdownMap = new Map();
  const trendMap = new Map();

  for (const item of transactions) {
    if (item.type === "expense" && item.transactionDate >= start) {
      const category = item.category?.name || "Uncategorized";
      breakdownMap.set(category, (breakdownMap.get(category) || 0) + item.amount);
    }

    const month = item.transactionDate.toISOString().slice(0, 7);
    const trend = trendMap.get(month) || { month, income: 0, expense: 0 };
    trend[item.type] += item.amount;
    trendMap.set(month, trend);
  }

  const content = await generateMonthlyInsights({
    totalIncome,
    totalExpense,
    savingsRate: totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0,
    expenseBreakdown: [...breakdownMap.entries()].map(([category, amount]) => ({ category, amount })),
    previousMonths: [...trendMap.values()],
    currency: await getUserCurrency(userId),
  });

  return { content, periodStart: start, periodEnd: new Date() };
};

const buildSavingsTips = async (userId) => {
  const since = new Date();
  since.setDate(since.getDate() - 30);
  const transactions = await Transaction.find({ user: userId, transactionDate: { $gte: since } }).populate("category");
  const topMap = new Map();
  let monthlyIncome = 0;

  for (const item of transactions) {
    if (item.type === "income") monthlyIncome += item.amount;
    if (item.type === "expense") {
      const category = item.category?.name || "Uncategorized";
      const row = topMap.get(category) || { category, amount: 0, transactionCount: 0 };
      row.amount += item.amount;
      row.transactionCount += 1;
      topMap.set(category, row);
    }
  }

  const content = await generateSavingTips({
    topCategories: [...topMap.values()].sort((a, b) => b.amount - a.amount).slice(0, 5),
    monthlyIncome,
    currency: await getUserCurrency(userId),
  });

  return { content, periodStart: null, periodEnd: null };
};

const buildBudgetAlert = async (userId, categoryId) => {
  if (!categoryId) {
    const err = new Error("category id is required for budget_alert");
    err.status = 400;
    throw err;
  }

  const budget = await Budget.findOne({ user: userId, category: categoryId }).populate("category");
  if (!budget) {
    const err = new Error("Budget not found for category");
    err.status = 404;
    throw err;
  }

  const start = firstDayOfMonth();
  const spent = await Transaction.aggregate([{ $match: { user: budget.user, category: budget.category._id, type: "expense", transactionDate: { $gte: start } } }, { $group: { _id: null, total: { $sum: "$amount" } } }]);
  const now = new Date();

  const content = await generateBudgetAlert({
    categoryName: budget.category.name,
    budgetAmount: budget.amount,
    spentAmount: spent[0]?.total || 0,
    dayIntoPeriod: now.getDate(),
    totalPeriodDays: new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
    currency: await getUserCurrency(userId),
  });

  return { content, periodStart: null, periodEnd: null };
};

export const generateInsights = async (req, res) => {
  const { type, categoryId } = req.body;
  if (!type) return res.status(400).json({ message: "Insights type is required" });

  try {
    let result;
    if (type === "monthly_summary") result = await buildMonthlyInsights(req.userId);
    else if (type === "savings_tips") result = await buildSavingsTips(req.userId);
    else if (type === "budget_alert") result = await buildBudgetAlert(req.userId, categoryId);
    else return res.status(400).json({ message: "Unknown insight type" });

    const inserted = await AiInsight.create({ user: req.userId, insightType: type, periodStartDate: result.periodStart, periodEndDate: result.periodEnd, contentJson: result.content });
    res.status(201).json(inserted);
  } catch (error) {
    console.error("GenerateInsights Error:", error);
    res.status(error.status || 500).json({ message: error.message || "Server error" });
  }
};

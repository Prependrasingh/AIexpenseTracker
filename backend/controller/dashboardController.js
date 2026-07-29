import Category from "../models/Category.js";
import Transaction from "../models/Transaction.js";

const monthRange = (offset = 0) => {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const end = new Date(now.getFullYear(), now.getMonth() + offset + 1, 1);
  return { start, end };
};

const sumByType = (transactions, type) => transactions.filter((item) => item.type === type).reduce((sum, item) => sum + item.amount, 0);

export const getSummary = async (req, res) => {
  try {
    const current = monthRange();
    const previous = monthRange(-1);
    const transactions = await Transaction.find({ user: req.userId });
    const currentMonth = transactions.filter((item) => item.transactionDate >= current.start && item.transactionDate < current.end);
    const lastMonth = transactions.filter((item) => item.transactionDate >= previous.start && item.transactionDate < previous.end);
    const totalIncome = sumByType(transactions, "income");
    const totalExpense = sumByType(transactions, "expense");

    res.status(200).json({
      income_this_month: sumByType(currentMonth, "income"),
      expense_this_month: sumByType(currentMonth, "expense"),
      income_last_month: sumByType(lastMonth, "income"),
      expense_last_month: sumByType(lastMonth, "expense"),
      total_income: totalIncome,
      total_expense: totalExpense,
      total_transactions: transactions.length,
      balance: totalIncome - totalExpense,
      balance_this_month: sumByType(currentMonth, "income") - sumByType(currentMonth, "expense"),
      balance_last_month: sumByType(lastMonth, "income") - sumByType(lastMonth, "expense"),
    });
  } catch (error) {
    console.error("getSummary Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const getcategoryBreakdown = async (req, res) => {
  try {
    const categories = await Category.find({ user: req.userId });
    const transactions = await Transaction.find({ user: req.userId, type: "expense" });
    const rows = categories.map((category) => {
      const related = transactions.filter((transaction) => String(transaction.category) === String(category._id));
      return { id: category._id, name: category.name, icon: category.icon, color: category.color, total_spent: related.reduce((sum, item) => sum + item.amount, 0), total_transactions: related.length };
    }).sort((a, b) => b.total_spent - a.total_spent);

    res.status(200).json(rows);
  } catch (error) {
    console.error("getCategoryBreakdown Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const getMontlyTrend = async (req, res) => {
  try {
    const transactions = await Transaction.find({ user: req.userId }).sort({ transactionDate: 1 });
    const trend = new Map();

    for (const transaction of transactions) {
      const month = transaction.transactionDate.toISOString().slice(0, 7);
      const row = trend.get(month) || { month, income: 0, expense: 0 };
      row[transaction.type] += transaction.amount;
      trend.set(month, row);
    }

    res.status(200).json([...trend.values()]);
  } catch (error) {
    console.error("getMonthlyTrend Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

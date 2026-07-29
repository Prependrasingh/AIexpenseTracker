import Budget from "../models/Budget.js";
import Transaction from "../models/Transaction.js";
import User from "../models/User.js";
import { analyzeBudgetList } from "../utilities/gemini.js";

const formatBudget = async (budget) => {
  const spent = await Transaction.aggregate([
    { $match: { user: budget.user, category: budget.category._id || budget.category, type: "expense", transactionDate: { $gte: budget.startDate, $lte: budget.endDate } } },
    { $group: { _id: null, total: { $sum: "$amount" } } },
  ]);

  return {
    id: budget._id,
    category_id: budget.category._id || budget.category,
    amount: budget.amount,
    period: budget.period,
    start_date: budget.startDate?.toISOString().split("T")[0],
    end_date: budget.endDate?.toISOString().split("T")[0],
    category_name: budget.category?.name,
    category_icon: budget.category?.icon,
    category_color: budget.category?.color,
    spent: spent[0]?.total || 0,
  };
};

export const getBudget = async (req, res) => {
  try {
    const budgets = await Budget.find({ user: req.userId }).populate("category");
    res.json(await Promise.all(budgets.map(formatBudget)));
  } catch (error) {
    console.error("getBudget Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const createBudget = async (req, res) => {
  const { categoryId, amount, period = "monthly", startDate } = req.body;
  if (!categoryId || !amount) return res.status(400).json({ message: "Category and amount are required" });
  if (!["monthly", "weekly"].includes(period)) return res.status(400).json({ message: "Period must be monthly or weekly" });

  try {
    const today = new Date();
    const start = new Date(startDate || new Date(today.getFullYear(), today.getMonth(), 1));
    const end = new Date(start);
    period === "weekly" ? end.setDate(end.getDate() + 6) : (end.setMonth(end.getMonth() + 1), end.setDate(end.getDate() - 1));
    const budget = await Budget.create({ user: req.userId, category: categoryId, amount, period, startDate: start, endDate: end });
    res.status(201).json({ budget });
  } catch (error) {
    if (error.code === 11000) return res.status(400).json({ message: "Budget already exists for this category and period" });
    console.error("createBudget Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const updateBudget = async (req, res) => {
  try {
    const budget = await Budget.findOneAndUpdate({ _id: req.params.id, user: req.userId }, { $set: req.body }, { new: true, runValidators: true });
    if (!budget) return res.status(404).json({ message: "Budget not found" });
    res.json({ budget });
  } catch (error) {
    console.error("updateBudget Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const deleteBudget = async (req, res) => {
  try {
    const budget = await Budget.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!budget) return res.status(404).json({ message: "Budget not found" });
    res.json({ message: "Budget deleted successfully" });
  } catch (error) {
    console.error("deleteBudget Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const getBudgets = async (req, res) => {
  try {
    const budgets = await Budget.find({ user: req.userId }).populate("category");
    if (budgets.length === 0) return res.json({ analyses: [] });
    const user = await User.findById(req.userId).select("currency");
    const data = await analyzeBudgetList({ budgets: await Promise.all(budgets.map(formatBudget)), currency: user?.currency || "RUPEES" });
    res.json(data);
  } catch (error) {
    console.error("getBudgets Error", error);
    res.status(500).json({ message: error.message || "sever error" });
  }
};

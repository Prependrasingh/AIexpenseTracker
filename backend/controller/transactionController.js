import Transaction from "../models/Transaction.js";
import User from "../models/User.js";
import { analyzeTransactionList } from "../utilities/gemini.js";

const formatTransaction = (transaction) => ({
  id: transaction._id,
  user_id: transaction.user,
  category_id: transaction.category?._id || transaction.category,
  amount: transaction.amount,
  type: transaction.type,
  description: transaction.description,
  notes: transaction.notes,
  transaction_date: transaction.transactionDate?.toISOString().split("T")[0],
  currency: transaction.currency,
  created_at: transaction.createdAt,
  category_name: transaction.category?.name,
  category_icon: transaction.category?.icon,
  category_color: transaction.category?.color,
});

export const getTransactions = async (req, res) => {
  const { startDate, endDate, categoryId, type, search, limit = 50, offset = 0 } = req.query;
  const filter = { user: req.userId };

  if (startDate || endDate) filter.transactionDate = {};
  if (startDate) filter.transactionDate.$gte = new Date(startDate);
  if (endDate) filter.transactionDate.$lte = new Date(endDate);
  if (categoryId) filter.category = categoryId;
  if (type) filter.type = type;
  if (search) filter.$or = [{ description: new RegExp(search, "i") }, { notes: new RegExp(search, "i") }];

  try {
    const transactions = await Transaction.find(filter).populate("category").sort({ transactionDate: -1 }).limit(Number(limit)).skip(Number(offset));
    res.json(transactions.map(formatTransaction));
  } catch (error) {
    console.error("Error fetching transactions:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const createTransaction = async (req, res) => {
  const { categoryId, amount, type, description, notes, transactionDate } = req.body;

  if (!amount || !type || !transactionDate) return res.status(400).json({ message: "Amount, type and transaction date are required" });
  if (!["income", "expense"].includes(type)) return res.status(400).json({ message: "Type must be income or expense" });

  try {
    const transaction = await Transaction.create({ user: req.userId, category: categoryId || undefined, amount, type, description, notes, transactionDate });
    res.status(201).json(formatTransaction(transaction));
  } catch (error) {
    console.error("createTransaction Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const getTransactionById = async (req, res) => {
  try {
    const transaction = await Transaction.findOne({ _id: req.params.id, user: req.userId }).populate("category");
    if (!transaction) return res.status(404).json({ message: "Transaction not found" });
    res.json(formatTransaction(transaction));
  } catch (error) {
    console.error("getTransactionById Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const updateTransaction = async (req, res) => {
  const { categoryId, amount, type, description, notes, transactionDate } = req.body;

  try {
    const transaction = await Transaction.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      { $set: { ...(categoryId !== undefined && { category: categoryId }), ...(amount !== undefined && { amount }), ...(type !== undefined && { type }), ...(description !== undefined && { description }), ...(notes !== undefined && { notes }), ...(transactionDate !== undefined && { transactionDate }) } },
      { new: true, runValidators: true },
    ).populate("category");

    if (!transaction) return res.status(404).json({ message: "Transaction not found" });
    res.json(formatTransaction(transaction));
  } catch (error) {
    console.error("updateTransaction Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const deleteTransaction = async (req, res) => {
  try {
    const transaction = await Transaction.findOneAndDelete({ _id: req.params.id, user: req.userId });
    if (!transaction) return res.status(404).json({ message: "Transaction not found" });
    res.status(200).json({ message: "Transaction deleted successfully" });
  } catch (error) {
    console.error("deleteTransaction Error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const analyzeTransaction = async (req, res) => {
  const { transactionIds } = req.body;
  if (!Array.isArray(transactionIds) || transactionIds.length === 0) return res.status(400).json({ message: "Transaction Id's array is required" });

  try {
    const transactions = await Transaction.find({ _id: { $in: transactionIds.slice(0, 50) }, user: req.userId }).populate("category").sort({ transactionDate: -1 });
    if (transactions.length === 0) return res.status(400).json({ message: "No transactions found for analysis" });

    const user = await User.findById(req.userId).select("currency");
    const analysis = await analyzeTransactionList({ transactions: transactions.map(formatTransaction), currency: user?.currency || "RUPEES" });
    res.json(analysis);
  } catch (error) {
    console.error("analyzeTransactionList Error", error);
    res.status(500).json({ message: error.message || "server error" });
  }
};

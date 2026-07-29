import mongoose from "mongoose";

const transactionSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: "Category" },
  amount: { type: Number, required: true, min: 0 },
  type: { type: String, enum: ["income", "expense"], required: true },
  description: { type: String },
  notes: { type: String },
  transactionDate: { type: Date, required: true, index: true },
  currency: { type: String, default: "RUPEES" },
}, { timestamps: true });

transactionSchema.index({ user: 1, transactionDate: -1 });
transactionSchema.index({ category: 1 });

export default mongoose.model("Transaction", transactionSchema);

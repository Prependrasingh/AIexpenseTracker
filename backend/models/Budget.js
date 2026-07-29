import mongoose from "mongoose";

const budgetSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  category: { type: mongoose.Schema.Types.ObjectId, ref: "Category", required: true },
  amount: { type: Number, required: true, min: 0 },
  period: { type: String, enum: ["weekly", "monthly"], default: "monthly" },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
}, { timestamps: true });

budgetSchema.index({ user: 1, category: 1, startDate: 1, endDate: 1 }, { unique: true });

export default mongoose.model("Budget", budgetSchema);

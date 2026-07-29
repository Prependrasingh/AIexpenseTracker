import mongoose from "mongoose";

const aiInsightSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  insightType: { type: String, required: true },
  periodStartDate: { type: Date },
  periodEndDate: { type: Date },
  contentJson: { type: mongoose.Schema.Types.Mixed, required: true },
}, { timestamps: true });

aiInsightSchema.index({ user: 1, periodStartDate: -1, periodEndDate: -1 });

export default mongoose.model("AiInsight", aiInsightSchema);

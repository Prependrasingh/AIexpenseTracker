import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

if (!process.env.GEMINI_API_KEY) {
  console.error(
    "WARNING: GEMINI_API_KEY is not set. AI features will not work.",
  );
}

const getAI = () => {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured");
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
};

// ── Strip markdown code fences from Gemini response ──────────────────────────
const stripMarkdown = (text) => {
  let cleaned = text.trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.replace(/```json\n?/g, "").replace(/```\n?$/g, "");
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/```\n?/g, "");
  }
  return cleaned.trim();
};

// ── Generate Monthly Insights ─────────────────────────────────────────────────
export const generateMonthlyInsights = async ({
  totalIncome,
  totalExpense,
  savingsRate,
  expenseBreakdown,
  previousMonths,
  currency = "RUPEES",
}) => {
  const breakDownText =
    expenseBreakdown.length > 0
      ? expenseBreakdown
          .map((c) => `- ${c.category}: ${currency} ${c.amount.toFixed(2)}`)
          .join("\n")
      : "- No expenses recorded yet";

  const trendText =
    previousMonths.length > 0
      ? previousMonths
          .map(
            (m) =>
              `- ${m.month}: Income ${currency} ${m.income.toFixed(2)}, Expenses ${currency} ${m.expense.toFixed(2)}`,
          )
          .join("\n")
      : "- No previous month data available";

  const prompt = `Analyze this user's monthly financial data and generate actionable insights.

Currency: ${currency}
Total Income (this month): ${currency} ${totalIncome.toFixed(2)}
Total Expenses (this month): ${currency} ${totalExpense.toFixed(2)}
Savings Rate: ${savingsRate.toFixed(1)}%

Expense Breakdown by Category (this month):
${breakDownText}

Previous Months Trend:
${trendText}

Return ONLY valid JSON (no markdown, no commentary) in this exact structure:
{
  "summary": "2-3 sentences about the user's financial health this month",
  "highlights": ["Positive observation 1", "Positive observation 2"],
  "concerns": ["Concern 1", "Concern 2"],
  "recommendations": [
    {
      "title": "Short title",
      "detail": "Actionable suggestion (1-2 sentences)"
    }
  ],
  "topSpendingCategory": "Category name or null",
  "estimatedMonthlySavings": number,
  "healthScore": number
}

Constraints:
- "healthScore" must be an integer between 0 and 100
- Provide exactly 3 recommendations
- Reference actual numbers from the data
- Tone: friendly but honest`;

  try {
    const result = await getAI().models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    // Extract generated text
    const text = result.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      console.dir(result, { depth: null });
      throw new Error("Gemini returned an empty response.");
    }

    const cleaned = stripMarkdown(text);

    return JSON.parse(cleaned);
  } catch (error) {
    console.error("GEMINI API error (monthly insights):", error);
    throw new Error(
      "Failed to generate monthly insights, please try again later",
    );
  }
};

// ── Generate Budget Alert ─────────────────────────────────────────────────────
export const generateBudgetAlert = async ({
  categoryName,
  budgetAmount,
  spentAmount,
  dayIntoPeriod,
  totalPeriodDays,
  currency = "RUPEES",
}) => {
  const remainingAmount = budgetAmount - spentAmount;
  const percentageUsed = (spentAmount / budgetAmount) * 100;
  const percentagePeriodElapsed = (dayIntoPeriod / totalPeriodDays) * 100;
  const isOverBudget = spentAmount > budgetAmount;
  const expectedSpendByNow = (dayIntoPeriod / totalPeriodDays) * budgetAmount;
  const spendingPace = spentAmount > expectedSpendByNow ? "ahead" : "behind";

  const prompt = `Analyze this budget data and generate a concise budget alert for the user.

Currency: ${currency}
Category: ${categoryName}
Budget Amount: ${currency} ${budgetAmount.toFixed(2)}
Amount Spent: ${currency} ${spentAmount.toFixed(2)}
Remaining Amount: ${currency} ${remainingAmount.toFixed(2)}
Percentage Used: ${percentageUsed.toFixed(1)}%
Day ${dayIntoPeriod} of ${totalPeriodDays} days (${percentagePeriodElapsed.toFixed(1)}% of period elapsed)
Over Budget: ${isOverBudget}
Spending Pace: ${spendingPace} of expected pace

Return ONLY valid JSON (no markdown, no commentary) in this exact structure:
{
  "alertMessage": "1-2 sentence alert message referencing actual numbers and category name",
  "severity": "safe",
  "percentageUsed": number,
  "remainingAmount": number,
  "recommendation": "1 actionable sentence on what the user should do",
  "projectedOverspend": number or null,
  "isOverBudget": boolean
}

Constraints:
- "severity" must be exactly one of:
    "safe"     → percentageUsed < 70%
    "warning"  → percentageUsed 70% to 89%
    "danger"   → percentageUsed 90% to 99%
    "critical" → percentageUsed >= 100%
- "projectedOverspend": estimated extra amount user will exceed budget by end of period, or null if on track
- "percentageUsed": number rounded to 1 decimal place
- "remainingAmount": number rounded to 2 decimal places
- Reference actual numbers and category name in alertMessage
- Tone: direct and helpful`;

  try {
    const result = await getAI().models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const text = result.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      console.dir(result, { depth: null });
      throw new Error("Gemini returned an empty response.");
    }

    const cleaned = stripMarkdown(text);
    return JSON.parse(cleaned);
  } catch (error) {
    console.error("GEMINI API error (budget alert):", error);
    throw new Error("Failed to generate budget alert, please try again later");
  }
};

// ── Generate Saving Tips ──────────────────────────────────────────────────────
export const generateSavingTips = async ({
  topCategories,
  monthlyIncome,
  currency = "RUPEES",
}) => {
  const categoryText =
    topCategories.length > 0
      ? topCategories
          .map((c) => `- ${c.category}: ${currency} ${c.amount.toFixed(2)}`)
          .join("\n")
      : "- No top categories available";

  const prompt = `Generate personalized saving tips based on user's spending.

Currency: ${currency}
Monthly Income: ${currency} ${monthlyIncome.toFixed(2)}

Top Spending Categories:
${categoryText}

Return ONLY valid JSON (no markdown, no commentary) in this exact structure:
{
  "tips": [
    {
      "title": "Tip title",
      "detail": "Actionable saving suggestion"
    }
  ],
  "potentialMonthlySavings": number
}

Constraints:
- Provide exactly 3 tips
- Reference actual spending categories
- Tone: motivating and practical`;

  try {
    const result = await getAI().models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const text = result.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      console.dir(result, { depth: null });
      throw new Error("Gemini returned an empty response.");
    }

    const cleaned = stripMarkdown(text);
    return JSON.parse(cleaned);
  } catch (error) {
    console.error("GEMINI API error (saving tips):", error);
    throw new Error("Failed to generate saving tips, please try again later");
  }
};

// ── Analyze Transaction List ──────────────────────────────────────────────────
export const analyzeTransactionList = async ({
  transactions,
  currency = "RUPEES",
}) => {
  const formatDate = (d) => {
    if (!d) return "";
    if (d instanceof Date) {
      // ✅ Fix 1: was getFullYear() — missing "d." prefix, so it called undefined
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      // ✅ Fix 2: variable is named "date" but template literal used ${day} (undefined)
      const date = String(d.getDate()).padStart(2, "0");
      return `${y}-${m}-${date}`;
    }
    return String(d).split("T")[0];
  };

  const lines = transactions
    .slice(0, 50)
    .map((t) => {
      const date = formatDate(t.transaction_date);
      const amt = parseFloat(t.amount).toFixed(2);
      const cat = t.category_name || "uncategorized";
      const desc = t.description ? ` | ${t.description}` : "";
      return `- ${date}: ${t.type} ${currency} ${amt} | ${cat}${desc}`;
    })
    .join("\n");

  const prompt = `Analyze these ${transactions.length} transactions and provide concise, helpful spending insights. Focus on patterns and notable trends.

Transactions:
${lines}

Return ONLY valid JSON (no markdown, no commentary) in this exact structure:
{
  "insight": "2-4 sentence analysis with specific numbers from the data",
  "highlights": "Single short phrase capturing the key takeaway (e.g., 'Heavy on Dining', 'Stable income', 'High utility spend')"
}

Constraints:
- Reference actual amounts and category names from the data
- Tone: friendly and helpful`;

  try {
    const result = await getAI().models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const text = result.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      console.dir(result, { depth: null });
      throw new Error("Gemini returned an empty response.");
    }

    const cleaned = stripMarkdown(text);
    return JSON.parse(cleaned);
  } catch (error) {
    console.error("GEMINI API error (analyze transactions):", error);
    throw new Error("Failed to analyze transactions.");
  }
};

// ── Analyze Budget List ───────────────────────────────────────────────────────
export const analyzeBudgetList = async ({ budgets, currency = "RUPEES" }) => {
  const lines = budgets
    .map((b) => {
      const spent = parseFloat(b.spent);
      const total = parseFloat(b.amount);
      const pct = total > 0 ? ((spent / total) * 100).toFixed(1) : "0.0";
      const remaining = (total - spent).toFixed(2);
      const isOverBudget = spent > total;
      return `- ${b.category_name} | Limit: ${currency} ${total.toFixed(2)} | Spent: ${currency} ${spent.toFixed(2)} | Remaining: ${currency} ${remaining} | Used: ${pct}% | Over Budget: ${isOverBudget}`;
    })
    .join("\n");

  const prompt = `You are a personal finance assistant. Analyze each budget below and provide actionable insights.

Currency: ${currency}

Budget Summary:
${lines}

Return ONLY valid JSON (no markdown, no commentary) in this exact structure:
{
  "budgets": [
    {
      "category": "Category name",
      "status": "safe" | "warning" | "danger" | "over",
      "insight": "One sentence specific to this category's numbers",
      "suggestion": "One actionable suggestion for this category"
    }
  ],
  "overallSummary": "2-3 sentences giving an overall picture of the user's budget health",
  "topConcern": "The single most urgent budget category name",
  "totalOverspend": number
}

Constraints:
- "status" must be exactly one of:
    "safe"    → used < 70%
    "warning" → used 70% to 89%
    "danger"  → used 90% to 99%
    "over"    → used >= 100% (over budget)
- "budgets" must include one entry per category provided
- "totalOverspend": total amount spent beyond all limits combined (0 if none)
- Reference actual category names and numbers
- Tone: constructive and solution-focused`;

  try {
    const result = await getAI().models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const text = result.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      console.dir(result, { depth: null });
      throw new Error("Gemini returned an empty response.");
    }

    const cleaned = stripMarkdown(text);
    return JSON.parse(cleaned);
  } catch (error) {
    console.error("GEMINI API error (analyze budget):", error);
    throw new Error("Failed to analyze budget, please try again later");
  }
};

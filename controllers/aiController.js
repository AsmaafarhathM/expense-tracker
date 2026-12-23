const Expense = require("../models/expense");
const {
    suggestCategory,
    parseExpenseText,
    generateSpendingInsights,
} = require("../utils/ai");

// POST /ai/suggest-category
exports.suggestCategory = async (req, res) => {
    try {
        const description = typeof req.body.description === "string" ? req.body.description.trim() : "";
        if (!description) {
            return res.status(400).json({ error: "Description is required" });
        }

        const result = await suggestCategory(description);
        res.status(200).json(result);
    } catch (err) {
        console.error("Error suggesting category:", err);
        res.status(500).json({ error: "Failed to suggest category" });
    }
};

// POST /ai/parse-expense
exports.parseExpense = async (req, res) => {
    try {
        const text = typeof req.body.text === "string" ? req.body.text.trim() : "";
        if (!text) {
            return res.status(400).json({ error: "Please enter an expense note" });
        }

        const result = await parseExpenseText(text);
        res.status(200).json(result);
    } catch (err) {
        console.error("Error parsing expense with AI:", err);
        res.status(500).json({ error: "AI could not parse that note. Please try again." });
    }
};

// GET /ai/insights
exports.getSpendingInsights = async (req, res) => {
    try {
        const expenses = await Expense.findAll({
            where: { userId: req.user.id },
            order: [["id", "DESC"]],
        });

        if (expenses.length === 0) {
            return res.status(200).json({
                summary: "Add a few expenses first so AI can analyze your spending patterns.",
                tips: [],
                total: 0,
                byCategory: {},
            });
        }

        const insights = await generateSpendingInsights(expenses);
        res.status(200).json(insights);
    } catch (err) {
        console.error("Error generating spending insights:", err);
        res.status(500).json({ error: "Failed to generate AI insights" });
    }
};

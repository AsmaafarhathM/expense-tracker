const Expense = require("../models/expense");
const { suggestCategory, generateSpendingInsights } = require("../utils/ai");
const { logError } = require("../utils/logger");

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
        logError("Error suggesting category", err);
        res.status(500).json({ error: "Failed to suggest category" });
    }
};

// GET /ai/insights
exports.getSpendingInsights = async (req, res) => {
    try {
        const expenses = await Expense.findAll({
            where: { userId: req.user.id },
        });

        if (expenses.length === 0) {
            return res.status(200).json({
                summary: "Add a few expenses first so AI can analyze your spending.",
                tips: [],
            });
        }

        const insights = await generateSpendingInsights(expenses);
        res.status(200).json(insights);
    } catch (err) {
        logError("Error generating spending insights", err);
        res.status(500).json({ error: "Failed to generate AI insights" });
    }
};

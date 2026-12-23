const sequelize = require("../utils/database");
const Expense = require("../models/expense");
const User = require("../models/user");
const { ALLOWED_CATEGORIES, suggestCategory } = require("../utils/ai");

// Helper to validate incoming expense payload (category is optional; AI fills it when missing/Auto)
function parseExpenseInput(body) {
    const amount = Number(body.amount);
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const rawCategory = typeof body.category === "string" ? body.category.trim() : "";
    const category = ALLOWED_CATEGORIES.includes(rawCategory) ? rawCategory : "";

    if (!Number.isFinite(amount) || amount <= 0 || !description) {
        return null;
    }
    return { amount, description, category };
}

// GET /expenses/getexpenses
exports.getExpenses = async (req, res) => {
    try {
        const expenses = await Expense.findAll({
            where: { userId: req.user.id },
            order: [["id", "ASC"]],
        });
        res.status(200).json(expenses);
    } catch (err) {
        console.error("Error fetching expenses:", err);
        res.status(500).json({ error: "Failed to fetch expenses" });
    }
};

// POST /expenses/addexpenses
exports.addExpense = async (req, res) => {
    const data = parseExpenseInput(req.body);
    if (!data) {
        return res.status(400).json({ error: "Valid amount and description are required" });
    }

    try {
        // Ask AI for a category if not explicitly chosen (runs outside the DB transaction)
        if (!data.category) {
            const suggested = await suggestCategory(data.description);
            data.category = suggested.category;
        }

        const expense = await sequelize.transaction(async (t) => {
            const created = await Expense.create(
                { ...data, userId: req.user.id },
                { transaction: t }
            );
            await User.increment(
                { totalExpenses: data.amount },
                { where: { id: req.user.id }, transaction: t }
            );
            return created;
        });

        res.status(201).json(expense);
    } catch (err) {
        console.error("Error creating expense:", err);
        res.status(500).json({ error: "Failed to create expense" });
    }
};

// DELETE /expenses/deleteexpenses/:id
exports.deleteExpense = async (req, res) => {
    try {
        const deleted = await sequelize.transaction(async (t) => {
            const expense = await Expense.findOne({
                where: { id: req.params.id, userId: req.user.id },
                transaction: t,
            });
            if (!expense) return false;

            await User.increment(
                { totalExpenses: -Number(expense.amount) },
                { where: { id: req.user.id }, transaction: t }
            );
            await expense.destroy({ transaction: t });
            return true;
        });

        if (!deleted) {
            return res.status(404).json({ error: "Expense not found" });
        }

        res.status(200).json({ message: "Expense deleted successfully" });
    } catch (err) {
        console.error("Error deleting expense:", err);
        res.status(500).json({ error: "Failed to delete expense" });
    }
};

// PUT /expenses/updateexpenses/:id
exports.updateExpense = async (req, res) => {
    const data = parseExpenseInput(req.body);
    if (!data) {
        return res.status(400).json({ error: "Valid amount and description are required" });
    }

    try {
        if (!data.category) {
            const suggested = await suggestCategory(data.description);
            data.category = suggested.category;
        }

        const updated = await sequelize.transaction(async (t) => {
            const expense = await Expense.findOne({
                where: { id: req.params.id, userId: req.user.id },
                transaction: t,
            });
            if (!expense) return null;

            const diff = data.amount - Number(expense.amount);
            await expense.update(data, { transaction: t });

            if (diff !== 0) {
                await User.increment(
                    { totalExpenses: diff },
                    { where: { id: req.user.id }, transaction: t }
                );
            }
            return expense;
        });

        if (!updated) {
            return res.status(404).json({ error: "Expense not found" });
        }

        res.status(200).json(updated);
    } catch (err) {
        console.error("Error updating expense:", err);
        res.status(500).json({ error: "Failed to update expense" });
    }
};

const sequelize = require("../utils/database");
const Expense = require("../models/expense");
const User = require("../models/user");

// Helper to validate incoming expense payload
function parseExpenseInput(body) {
    const amount = Number(body.amount);
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const category = typeof body.category === "string" ? body.category.trim() : "";

    if (!Number.isFinite(amount) || amount <= 0 || !description || !category) {
        return null;
    }
    return { amount, description, category };
}

// GET /expenses - fetch all expenses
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

// POST /expenses - create a new expense
exports.addExpense = async (req, res) => {
    try {
        const data = parseExpenseInput(req.body);
        if (!data) {
            return res.status(400).json({ error: "Valid amount, description, and category are required" });
        }

        const expense = await Expense.create({
            ...data,
            userId: req.user.id,
        });
        res.status(201).json(expense);
    } catch (err) {
        console.error("Error creating expense:", err);
        res.status(500).json({ error: "Failed to create expense" });
    }
};

// DELETE /expenses/:id - delete an expense
exports.deleteExpense = async (req, res) => {
    try {
        const expense = await Expense.findOne({
            where: { id: req.params.id, userId: req.user.id },
        });
        if (!expense) {
            return res.status(404).json({ error: "Expense not found" });
        }

        await expense.destroy();
        res.status(200).json({ message: "Expense deleted successfully" });
    } catch (err) {
        console.error("Error deleting expense:", err);
        res.status(500).json({ error: "Failed to delete expense" });
    }
};

// PUT /expenses/:id - edit an existing expense (Bonus)
exports.updateExpense = async (req, res) => {
    try {
        const expense = await Expense.findOne({
            where: { id: req.params.id, userId: req.user.id },
        });
        if (!expense) {
            return res.status(404).json({ error: "Expense not found" });
        }

        const data = parseExpenseInput(req.body);
        if (!data) {
            return res.status(400).json({ error: "Valid amount, description, and category are required" });
        }

        await expense.update(data);
        res.status(200).json(expense);
    } catch (err) {
        console.error("Error updating expense:", err);
        res.status(500).json({ error: "Failed to update expense" });
    }
};
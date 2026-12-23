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

exports.addExpense = async (req, res) => {
    const data = parseExpenseInput(req.body);
    if (!data) {
        return res.status(400).json({ error: "Valid amount and description are required" });
    }

    // Ask AI for a category before opening the DB transaction
    if (!data.category) {
        const suggested = await suggestCategory(data.description);
        data.category = suggested.category;
    }

    const t = await sequelize.transaction();
    try {
        const expense = await Expense.create(
            { ...data, userId: req.user.id },
            { transaction: t }
        );

        await User.increment(
            { totalExpenses: data.amount },
            { where: { id: req.user.id }, transaction: t }
        );

        await t.commit();
        res.status(201).json(expense);
    } catch (err) {
        await t.rollback();
        console.error("Error creating expense:", err);
        res.status(500).json({ error: "Failed to create expense" });
    }
};

exports.deleteExpense = async (req, res) => {
    const t = await sequelize.transaction();
    try {
            const expense = await Expense.findOne({
                where: { id: req.params.id, userId: req.user.id },
                transaction: t,
            });
                if (!expense) {
                    await t.rollback();
                    return res.status(404).json({ error: "Expense not found" });
                }

                await User.increment(
                    { totalExpenses: -Number(expense.amount) },
                    { where: { id: req.user.id }, transaction: t }
                );

                await expense.destroy({ transaction: t });

                await t.commit();
                res.status(200).json({ message: "Expense deleted successfully" });
            } catch (err) {
                await t.rollback();
                console.error("Error deleting expense:", err);
                res.status(500).json({ error: "Failed to delete expense" });
            }
        };

        exports.updateExpense = async (req, res) => {
            const data = parseExpenseInput(req.body);
            if (!data) {
                return res.status(400).json({ error: "Valid amount and description are required" });
            }

            if (!data.category) {
                const suggested = await suggestCategory(data.description);
                data.category = suggested.category;
            }

            const t = await sequelize.transaction();
            try {
                    const expense = await Expense.findOne({
                        where: { id: req.params.id, userId: req.user.id },
                        transaction: t,
                    });
                    if (!expense) {
                        await t.rollback();
                        return res.status(404).json({ error: "Expense not found" });
                    }

                        const diff = data.amount - Number(expense.amount);
                        await expense.update(data, { transaction: t });

                        if (diff !== 0) {
                            await User.increment(
                                { totalExpenses: diff },
                                { where: { id: req.user.id }, transaction: t }
                            );
                        }

                        await t.commit();
                        res.status(200).json(expense);
                    } catch (err) {
                        await t.rollback();
                        console.error("Error updating expense:", err);
                        res.status(500).json({ error: "Failed to update expense" });
                    }
                };

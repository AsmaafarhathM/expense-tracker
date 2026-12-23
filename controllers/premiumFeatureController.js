const sequelize = require("../utils/database");
const User = require("../models/user");
const Expense = require("../models/expense");

// GET /premium/showLeaderBoard
exports.getUserLeaderBoard = async (req, res) => {
    try {
        if (!req.user.isPremium) {
            return res.status(403).json({ error: "Buy premium membership to view the leaderboard" });
        }

        const users = await User.findAll({
            attributes: [
                "id",
                "name",
                [
                    sequelize.fn(
                        "COALESCE",
                        sequelize.fn("SUM", sequelize.col("Expenses.amount")),
                        0
                    ),
                    "total_cost",
                ],
            ],
            include: [
                {
                    model: Expense,
                    attributes: [],
                    required: false, // LEFT JOIN so users with 0 expenses still appear
                },
            ],
            group: ["User.id"],
            order: [[sequelize.literal("total_cost"), "DESC"]],
        });

        const leaderboard = users.map((user) => ({
            id: user.id,
            name: user.name,
            total_cost: Number(user.get("total_cost")),
        }));

        res.status(200).json(leaderboard);
    } catch (err) {
        console.error("Error fetching leaderboard:", err);
        res.status(500).json({ error: "Failed to fetch leaderboard" });
    }
};
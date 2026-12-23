const User = require("../models/user");

// GET /premium/showLeaderBoard
exports.getUserLeaderBoard = async (req, res) => {
    try {
        if (!req.user.isPremium) {
            return res.status(403).json({ error: "Buy premium membership to view the leaderboard" });
        }

        const users = await User.findAll({
            attributes: ["id", "name", ["totalExpenses", "total_cost"]],
            order: [["totalExpenses", "DESC"]],
            limit: 10,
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
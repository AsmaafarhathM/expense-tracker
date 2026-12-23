const express = require("express");
const aiController = require("../controllers/aiController");
const authenticate = require("../middleware/auth");

const router = express.Router();

router.post("/suggest-category", authenticate, aiController.suggestCategory);
router.post("/parse-expense", authenticate, aiController.parseExpense);
router.get("/insights", authenticate, aiController.getSpendingInsights);

module.exports = router;

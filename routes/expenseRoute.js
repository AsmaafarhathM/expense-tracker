const express = require("express");
const expenseController = require("../controllers/expenseController");
const authenticate = require("../middleware/auth");

const router = express.Router();

router.get("/getexpenses", authenticate, expenseController.getExpenses);
router.post("/addexpenses", authenticate, expenseController.addExpense);
router.delete("/deleteexpenses/:id", authenticate, expenseController.deleteExpense);
router.put("/updateexpenses/:id", authenticate, expenseController.updateExpense);

module.exports = router;
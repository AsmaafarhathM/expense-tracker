const express = require("express");
const purchaseController = require("../controllers/purchaseController");
const authenticate = require("../middleware/auth");

const router = express.Router();

router.post("/premium", authenticate, purchaseController.purchasePremium);
router.post("/verify", authenticate, purchaseController.verifyPayment);
router.get("/status", authenticate, purchaseController.getStatus);

module.exports = router;
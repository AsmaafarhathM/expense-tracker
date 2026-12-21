const express = require("express");
const userController = require("../controllers/userController");

const router = express.Router();

router.get("/signup", userController.getSignupPage);
router.post("/signup", userController.signup);

module.exports = router;
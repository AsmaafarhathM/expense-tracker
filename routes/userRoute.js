const express = require("express");
const userController = require("../controllers/userController");

const router = express.Router();

router.get("/signup", userController.getSignupPage);
router.post("/signup", userController.signup);
router.get("/login", userController.getLoginPage);
router.post("/login", userController.login);

module.exports = router;
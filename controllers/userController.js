const path = require("path");
const bcrypt = require("bcrypt");
const User = require("../models/user");
const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../utils/config");
const { logError } = require("../utils/logger");

// GET /user/signup - serve signup page
exports.getSignupPage = (req, res) => {
    res.sendFile(path.join(__dirname, "..", "public", "signup.html"));
};

// POST /user/signup - register a new user
exports.signup = async (req, res) => {
    try {
        const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const password = typeof req.body.password === "string" ? req.body.password : "";

        if (!name || !email || !password) {
            return res.status(400).json({ error: "Name, email, and password are required" });
        }

        if (password.length < 6) {
            return res.status(400).json({ error: "Password must be at least 6 characters" });
        }

        const existingUser = await User.findOne({ where: { email } });
        if (existingUser) {
            return res.status(409).json({ error: "Email already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name,
            email,
            password: hashedPassword,
        });

        res.status(201).json({
            message: "Signup successful",
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
            },
        });
    } catch (err) {
        if (err.name === "SequelizeUniqueConstraintError") {
            return res.status(409).json({ error: "Email already exists" });
        }
        logError("Error signing up user", err);
        res.status(500).json({ error: "Failed to sign up user" });
    }
};

// GET /user/login - serve login page
exports.getLoginPage = (req, res) => {
    res.sendFile(path.join(__dirname, "..", "public", "login.html"));
};

// POST /user/login - authenticate user
exports.login = async (req, res) => {
    try {
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
        const password = typeof req.body.password === "string" ? req.body.password : "";

        if (!email || !password) {
            return res.status(400).json({ error: "Email and password are required" });
        }

        const user = await User.findOne({ where: { email } });
        if (!user) {
            return res.status(404).json({ error: "User not found" });
        }

        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({ error: "User not authorized" });
        }

        const token = jwt.sign(
            { userId: user.id, name: user.name },
            JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.status(200).json({
            message: "User login successful",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
            },
        });
    } catch (err) {
        logError("Error logging in user", err);
        res.status(500).json({ error: "Failed to log in" });
    }
};
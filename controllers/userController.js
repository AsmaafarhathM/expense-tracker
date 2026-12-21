const path = require("path");
const bcrypt = require("bcrypt");
const User = require("../models/user");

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
        console.error("Error signing up user:", err);
        res.status(500).json({ error: "Failed to sign up user" });
    }
};
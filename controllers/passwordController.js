const path = require("path");
const axios = require("axios");
const bcrypt = require("bcrypt");
const sequelize = require("../utils/database");
const User = require("../models/user");
const ForgotPasswordRequest = require("../models/forgotPasswordRequest");
const { APP_URL } = require("../utils/config");
const { logError } = require("../utils/logger");

// POST /password/forgotpassword
exports.forgotPassword = async (req, res) => {
    try {
        const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
        if (!email) {
            return res.status(400).json({ error: "Email is required" });
        }

        const user = await User.findOne({ where: { email } });
        if (!user) {
            return res.status(404).json({ error: "User not found with this email" });
        }

        const apiKey = (process.env.BREVO_API_KEY || "").trim();
        const senderEmail = (process.env.BREVO_SENDER_EMAIL || "").trim();

        if (!apiKey || !senderEmail) {
            return res.status(500).json({ error: "Email service is not configured" });
        }

        const resetRequest = await ForgotPasswordRequest.create({
            userId: user.id,
            isActive: true,
        });

        const resetUrl = `${APP_URL}/password/resetpassword/${resetRequest.id}`;

        const brevoRes = await axios.post(
            "https://api.brevo.com/v3/smtp/email",
            {
                sender: {
                    name: "Expense Tracker",
                    email: senderEmail,
                },
                to: [
                    {
                        email: user.email,
                        name: user.name,
                    },
                ],
                subject: "Reset your Expense Tracker password",
                htmlContent: `
                    <h2>Password Reset Request</h2>
                    <p>Hi ${user.name},</p>
                    <p>Click the link below to reset your password (this link can be used only once):</p>
                    <p><a href="${resetUrl}">Reset My Password</a></p>
                    <p>If you did not request this, you can safely ignore this email.</p>
                `,
            },
            {
                headers: {
                    accept: "application/json",
                    "content-type": "application/json",
                    "api-key": apiKey,
                },
            }
        );

        console.log("Brevo accepted email:", { to: user.email, messageId: brevoRes.data?.messageId });

        res.status(200).json({
            message: "Password reset link sent! Check your inbox.",
        });
    } catch (err) {
        logError("Forgot password error", err);
        res.status(500).json({ error: "Failed to send email. Please try again." });
    }
};

exports.getResetPasswordPage = async (req, res) => {
    try {
        const resetRequest = await ForgotPasswordRequest.findOne({
            where: { id: req.params.id, isActive: true },
        });

        if (!resetRequest) {
            return res
                .status(400)
                .send("<h2>This password reset link is invalid or has already been used.</h2><a href='/user/login'>Back to Login</a>");
        }

        res.sendFile(path.join(__dirname, "..", "public", "reset-password.html"));
    } catch (err) {
        logError("Error loading reset page", err);
        res.status(500).send("Something went wrong.");
    }
};

exports.updatePassword = async (req, res) => {
    const password = typeof req.body.password === "string" ? req.body.password : "";
    if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters" });
    }

    const t = await sequelize.transaction();
    try {
        const resetRequest = await ForgotPasswordRequest.findOne({
            where: { id: req.params.id, isActive: true },
            transaction: t,
        });

        if (!resetRequest) {
            await t.rollback();
            return res.status(400).json({ error: "This reset link is invalid or has already been used" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        await User.update(
            { password: hashedPassword },
            { where: { id: resetRequest.userId }, transaction: t }
        );

        await resetRequest.update({ isActive: false }, { transaction: t });

        await t.commit();
        res.status(200).json({
            message: "Password updated successfully! You can now log in.",
        });
    } catch (err) {
        await t.rollback();
        logError("Error updating password", err);
        res.status(500).json({ error: "Failed to update password" });
    }
};
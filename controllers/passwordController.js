const axios = require("axios");
const User = require("../models/user");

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
                    <p>This is a dummy password reset email from Expense Tracker.</p>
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
            message: "Password reset email sent! Check your inbox.",
        });
    } catch (err) {
        console.error("Forgot password error:", err.response?.data || err.message);
        res.status(500).json({ error: "Failed to send email. Please try again." });
    }
};
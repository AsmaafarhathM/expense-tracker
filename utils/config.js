module.exports = {
    JWT_SECRET: process.env.JWT_SECRET,
    APP_URL: (process.env.APP_URL || `http://localhost:${process.env.PORT || 3000}`).replace(/\/+$/, ""),
    CASHFREE_ENV: (process.env.CASHFREE_ENV || "sandbox").toLowerCase() === "production" ? "production" : "sandbox",
    CASHFREE_APP_ID: process.env.CASHFREE_APP_ID,
    CASHFREE_SECRET_KEY: process.env.CASHFREE_SECRET_KEY,
    PREMIUM_AMOUNT: Number(process.env.PREMIUM_AMOUNT) || 1.00,
};

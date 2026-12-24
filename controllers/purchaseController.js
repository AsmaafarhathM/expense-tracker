const { Cashfree, CFEnvironment } = require("cashfree-pg");
const Order = require("../models/order");
const { logError } = require("../utils/logger");
const {
    APP_URL,
    CASHFREE_ENV,
    CASHFREE_APP_ID,
    CASHFREE_SECRET_KEY,
    PREMIUM_AMOUNT,
} = require("../utils/config");

const cashfree = new Cashfree(
    CASHFREE_ENV === "production" ? CFEnvironment.PRODUCTION : CFEnvironment.SANDBOX,
    CASHFREE_APP_ID,
    CASHFREE_SECRET_KEY
);

// POST /purchase/premium - create Cashfree order
exports.purchasePremium = async (req, res) => {
    try {
        const orderId = `order_${req.user.id}_${Date.now()}`;

        const request = {
            order_amount: PREMIUM_AMOUNT,
            order_currency: "INR",
            order_id: orderId,
            customer_details: {
                customer_id: String(req.user.id),
                customer_email: req.user.email,
                customer_name: req.user.name,
                customer_phone: "9876543210", // test phone for sandbox
            },
            order_meta: {
                return_url: `${APP_URL}/?order_id=${orderId}`,
                payment_methods: "cc,dc,upi",
            },
        };

        const response = await cashfree.PGCreateOrder(request);

        await Order.create({
            orderId,
            status: "PENDING",
            userId: req.user.id,
        });

        res.status(201).json({
            orderId,
            paymentSessionId: response.data.payment_session_id,
            cashfreeMode: CASHFREE_ENV,
        });
    } catch (err) {
        logError("Cashfree create order error", err);
        res.status(500).json({ error: "Failed to create payment order" });
    }
};

// POST /purchase/verify - verify order status with Cashfree & upgrade user
exports.verifyPayment = async (req, res) => {
    try {
        const { orderId } = req.body;
        if (!orderId) {
            return res.status(400).json({ error: "orderId is required" });
        }

        const order = await Order.findOne({
            where: { orderId, userId: req.user.id },
        });
        if (!order) {
            return res.status(404).json({ error: "Order not found" });
        }

        const response = await cashfree.PGOrderFetchPayments(orderId);
        const payments = Array.isArray(response.data) ? response.data : [];
        const isPaid = payments.some((payment) => payment.payment_status === "SUCCESS");
        const orderStatus = isPaid
            ? "SUCCESSFUL"
            : payments[0]?.payment_status || "FAILED";

        if (isPaid) {
            await order.update({ status: "SUCCESSFUL" });
            await req.user.update({ isPremium: true });

            return res.status(200).json({
                success: true,
                isPremium: true,
                message: "Transaction successful",
            });
        }

        await order.update({ status: "FAILED" });

        res.status(200).json({
            success: false,
            isPremium: req.user.isPremium,
            orderStatus,
            message: "TRANSACTION FAILED",
        });
    } catch (err) {
        logError("Cashfree verify error", err);
        res.status(500).json({ error: "Failed to verify payment" });
    }
};

// GET /purchase/status - check if logged-in user is already premium
exports.getStatus = (req, res) => {
    res.status(200).json({ isPremium: req.user.isPremium });
};
require("dotenv").config();
const path = require("path");
const express = require("express");

const User = require("./models/user");
const Expense = require("./models/expense");

const Order = require("./models/order");
const purchaseRoute = require("./routes/purchaseRoute");

const premiumFeatureRoute = require("./routes/premiumFeatureRoute");
const aiRoute = require("./routes/aiRoute");

const passwordRoute = require("./routes/passwordRoute");

const sequelize = require("./utils/database");
const expenseRoute = require("./routes/expenseRoute");
const userRoute = require("./routes/userRoute");

const ForgotPasswordRequest = require("./models/forgotPasswordRequest");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.use("/expenses", expenseRoute);
app.use("/user", userRoute);

app.use("/purchase", purchaseRoute);

app.use("/premium", premiumFeatureRoute);
app.use("/ai", aiRoute);

app.use("/password", passwordRoute);

User.hasMany(Order, { foreignKey: "userId" });
Order.belongsTo(User, { foreignKey: "userId" });


User.hasMany(Expense, { foreignKey: "userId" });
Expense.belongsTo(User, { foreignKey: "userId" });

User.hasMany(ForgotPasswordRequest, { foreignKey: "userId" });
ForgotPasswordRequest.belongsTo(User, { foreignKey: "userId" });

async function startServer() {
    try {
        await sequelize.sync();
        app.listen(PORT, () => {
            console.log(`Server running at http://localhost:${PORT}`);
        });
    } catch (err) {
        console.error("Database connection failed:", err);
    }
}

startServer();
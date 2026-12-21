const path = require("path");
const express = require("express");

const sequelize = require("./utils/database");
const expenseRoute = require("./routes/expenseRoute");
const userRoute = require("./routes/userRoute");

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.use("/expenses", expenseRoute);
app.use("/user", userRoute);


sequelize
    .sync()
    .then(() => {
        app.listen(PORT, () => {
            console.log(`Server running at http://localhost:${PORT}`);
        });
    })
    .catch((err) => {
        console.error("Database connection failed:", err);
    });
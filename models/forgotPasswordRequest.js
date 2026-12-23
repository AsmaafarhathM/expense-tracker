const { DataTypes } = require("sequelize");
const sequelize = require("../utils/database");

const ForgotPasswordRequest = sequelize.define(
    "ForgotPasswordRequest",
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            allowNull: false,
            primaryKey: true,
        },
        isActive: {
            type: DataTypes.BOOLEAN,
            allowNull: false,
            defaultValue: true,
        },
    },
    {
        tableName: "forgot_password_requests",
    }
);

module.exports = ForgotPasswordRequest;
const fs = require("fs");
const path = require("path");
const morgan = require("morgan");

const logsDir = path.join(__dirname, "..", "logs");
const errorLogPath = path.join(logsDir, "error.log");
const accessLogPath = path.join(logsDir, "access.log");

// Ensure logs/ folder exists
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
}

const accessLogStream = fs.createWriteStream(accessLogPath, { flags: "a" });
const errorLogStream = fs.createWriteStream(errorLogPath, { flags: "a" });

// Logs every HTTP request to logs/access.log, and HTTP >= 400 responses to logs/error.log
const requestLogger = [
    morgan("combined", { stream: accessLogStream }),
    morgan("combined", {
        stream: errorLogStream,
        skip: (req, res) => res.statusCode < 400,
    }),
];

function logError(context, err) {
    const timestamp = new Date().toISOString();
    const detail = err?.response?.data
        ? JSON.stringify(err.response.data)
        : err?.stack || err?.message || String(err);

    const entry = `[${timestamp}] ERROR | ${context} | ${detail}`;
    console.error(entry);
    errorLogStream.write(`${entry}\n`);
}

// Global Express error handler
function errorHandler(err, req, res, next) {
    logError(`${req.method} ${req.originalUrl}`, err);
    if (res.headersSent) return next(err);
    res.status(err.status || 500).json({ error: "Internal server error" });
}

module.exports = {
    logError,
    requestLogger,
    errorHandler,
};

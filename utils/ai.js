const { GoogleGenAI } = require("@google/genai");

const ALLOWED_CATEGORIES = ["Movie", "Food", "Fuel", "Shopping", "Travel", "Other"];
const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-3.8-flash";

let cachedClient = null;
let cachedApiKey = null;

function getClient() {
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey) return null;

    if (!cachedClient || cachedApiKey !== apiKey) {
        cachedClient = new GoogleGenAI({ apiKey });
        cachedApiKey = apiKey;
    }
    return cachedClient;
}

function normalizeCategory(raw) {
    if (typeof raw !== "string") return "Other";
    const cleaned = raw.trim().toLowerCase().replace(/[^a-z]/g, "");
    const match = ALLOWED_CATEGORIES.find((c) => c.toLowerCase() === cleaned);
    return match || "Other";
}

function parseJsonResponse(text) {
    if (typeof text !== "string") return null;
    const stripped = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    return JSON.parse(stripped);
}

// Lightweight keyword fallback used only if Gemini is unavailable
function fallbackCategorize(description) {
    const text = String(description || "").toLowerCase();
    if (/(pizza|domino|burger|lunch|dinner|breakfast|food|cafe|coffee|tea|restaurant|swiggy|zomato|biryani|snack|grocery|groceries|milk|bread|meal|kfc|mcdonald)/.test(text)) {
        return "Food";
    }
    if (/(petrol|diesel|fuel|gas station|cng|shell|indian oil|hpcl|bpcl)/.test(text)) {
        return "Fuel";
    }
    if (/(movie|cinema|pvr|inox|netflix|prime|hotstar|spotify|concert|ticket|show|theatre|theater)/.test(text)) {
        return "Movie";
    }
    if (/(uber|ola|rapido|auto|cab|taxi|bus|train|metro|flight|airport|hotel|trip|travel|toll|parking)/.test(text)) {
        return "Travel";
    }
    if (/(amazon|flipkart|myntra|clothes|shirt|shoes|mall|shop|shopping|laptop|phone|watch|bag|gift)/.test(text)) {
        return "Shopping";
    }
    return "Other";
}

async function suggestCategory(description) {
    const ai = getClient();
    if (!ai) {
        return { category: fallbackCategorize(description), source: "fallback" };
    }

    try {
        const response = await ai.models.generateContent({
            model: MODEL_NAME,
            contents: `Categorize this expense description into exactly ONE category from this list: ${ALLOWED_CATEGORIES.join(", ")}.
Reply with ONLY the single category name and nothing else.

Expense description: "${description}"`,
            config: {
                temperature: 0,
            },
        });

        return {
            category: normalizeCategory(response.text),
            source: "ai",
        };
    } catch (err) {
        console.error("Gemini suggestCategory error:", err.message);
        return {
            category: fallbackCategorize(description),
            source: "fallback",
        };
    }
}

async function parseExpenseText(text) {
    const ai = getClient();
    if (!ai) {
        throw new Error("GEMINI_API_KEY is not configured");
    }

    const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Extract the expense details from this user message:
"${text}"

Return a JSON object with exactly these keys:
- "amount": positive number (null if missing)
- "description": short clean expense description string
- "category": exactly ONE of ${JSON.stringify(ALLOWED_CATEGORIES)}`,
        config: {
            responseMimeType: "application/json",
            temperature: 0,
        },
    });

    const parsed = parseJsonResponse(response.text);
    const amount = parsed?.amount !== null && parsed?.amount !== undefined ? Number(parsed.amount) : null;
    const description = typeof parsed?.description === "string" ? parsed.description.trim() : "";

    return {
        amount: Number.isFinite(amount) && amount > 0 ? amount : null,
        description,
        category: normalizeCategory(parsed?.category),
    };
}

async function generateSpendingInsights(expenses) {
    const ai = getClient();
    if (!ai) {
        throw new Error("GEMINI_API_KEY is not configured");
    }

    const total = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    const byCategory = {};
    for (const e of expenses) {
        const cat = e.category || "Other";
        byCategory[cat] = Number(((byCategory[cat] || 0) + Number(e.amount || 0)).toFixed(2));
    }

    const topExpenses = [...expenses]
        .sort((a, b) => Number(b.amount) - Number(a.amount))
        .slice(0, 5)
        .map((e) => `${e.description} (${e.category}): ₹${Number(e.amount).toFixed(2)}`);

    const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `You are a concise, helpful personal finance assistant for an Indian user (currency: ₹ INR).
Analyze this user's expense summary:
- Total spent: ₹${total.toFixed(2)}
- Number of expenses: ${expenses.length}
- Spending by category: ${JSON.stringify(byCategory)}
- Top expenses: ${topExpenses.join("; ")}

Return a JSON object with:
- "summary": 1-2 short friendly sentences summarizing their spending pattern
- "tips": array of 3 short, specific, actionable money-saving tips`,
        config: {
            responseMimeType: "application/json",
            temperature: 0.4,
        },
    });

    const parsed = parseJsonResponse(response.text);
    return {
        summary: typeof parsed?.summary === "string" ? parsed.summary.trim() : "Here is your spending overview.",
        tips: Array.isArray(parsed?.tips)
            ? parsed.tips.filter((t) => typeof t === "string" && t.trim()).slice(0, 4)
            : [],
        total: Number(total.toFixed(2)),
        byCategory,
    };
}

module.exports = {
    ALLOWED_CATEGORIES,
    suggestCategory,
    parseExpenseText,
    generateSpendingInsights,
};

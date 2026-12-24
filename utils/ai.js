const { GoogleGenAI } = require("@google/genai");
const { logError } = require("./logger");

const ALLOWED_CATEGORIES = ["Movie", "Food", "Fuel", "Shopping", "Travel", "Other"];
const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-3.8-flash";

function getClient() {
    const apiKey = (process.env.GEMINI_API_KEY || "").trim();
    return apiKey ? new GoogleGenAI({ apiKey }) : null;
}

function normalizeCategory(raw) {
    const cleaned = String(raw || "").trim().toLowerCase();
    return ALLOWED_CATEGORIES.find((c) => c.toLowerCase() === cleaned) || "Other";
}

// Used only if Gemini is unavailable
function fallbackCategorize(description) {
    const text = String(description || "").toLowerCase();
    if (/pizza|domino|burger|lunch|dinner|breakfast|food|cafe|coffee|swiggy|zomato|grocery/.test(text)) return "Food";
    if (/petrol|diesel|fuel|cng|gas/.test(text)) return "Fuel";
    if (/movie|cinema|pvr|inox|netflix|spotify|concert|ticket/.test(text)) return "Movie";
    if (/uber|ola|auto|cab|taxi|bus|train|metro|flight|hotel|trip|travel/.test(text)) return "Travel";
    if (/amazon|flipkart|myntra|clothes|shirt|shoes|mall|shop|laptop|phone|gift/.test(text)) return "Shopping";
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
            contents: `Pick ONE category from [${ALLOWED_CATEGORIES.join(", ")}] for this expense: "${description}". Reply with only the category name.`,
            config: { temperature: 0 },
        });
        return { category: normalizeCategory(response.text), source: "ai" };
    } catch (err) {
        logError("Gemini suggestCategory error", err);
        return { category: fallbackCategorize(description), source: "fallback" };
    }
}

async function generateSpendingInsights(expenses) {
    const ai = getClient();
    if (!ai) {
        throw new Error("GEMINI_API_KEY is not configured");
    }

    const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const byCategory = {};
    for (const e of expenses) {
        byCategory[e.category] = (byCategory[e.category] || 0) + Number(e.amount);
    }

    const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `You are a helpful personal finance assistant (currency: ₹ INR).
Total spent: ₹${total.toFixed(2)} across ${expenses.length} items.
By category: ${JSON.stringify(byCategory)}.
Return JSON with:
- "summary": 1-2 short sentences about their spending
- "tips": array of 3 short money-saving tips`,
        config: {
            responseMimeType: "application/json",
            temperature: 0.4,
        },
    });

    const raw = response.text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const parsed = JSON.parse(raw);

    return {
        summary: parsed.summary || "Here is your spending overview.",
        tips: Array.isArray(parsed.tips) ? parsed.tips.slice(0, 3) : [],
    };
}

module.exports = {
    ALLOWED_CATEGORIES,
    suggestCategory,
    generateSpendingInsights,
};

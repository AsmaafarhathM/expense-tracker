const appContainer = document.getElementById("app-container");
const expenseForm = document.getElementById("expense-form");
const amountInput = document.getElementById("amount");
const descriptionInput = document.getElementById("description");
const categoryInput = document.getElementById("category");
const expenseList = document.getElementById("expense-list");
const submitBtn = document.getElementById("submit-btn");
const logoutBtn = document.getElementById("logout-btn");

const token = localStorage.getItem("token");

if (!token) {
    window.location.replace("/user/login");
} else {
    initApp(token);
}

function redirectToLogin() {
    localStorage.removeItem("token");
    window.location.replace("/user/login");
}

function initApp(authToken) {
    const api = axios.create({
        baseURL: "/expenses",
        headers: {
            Authorization: `Bearer ${authToken}`,
        },
    });

    const aiApi = axios.create({
        baseURL: "/ai",
        headers: {
            Authorization: `Bearer ${authToken}`,
        },
    });

    const aiCategoryHint = document.getElementById("ai-category-hint");
    const smartAddInput = document.getElementById("smart-add-input");
    const smartAddBtn = document.getElementById("smart-add-btn");
    const smartAddStatus = document.getElementById("smart-add-status");
    const aiInsightsBtn = document.getElementById("ai-insights-btn");
    const aiInsightsSummary = document.getElementById("ai-insights-summary");
    const aiInsightsTips = document.getElementById("ai-insights-tips");

    let expenses = [];
    let editingId = null;
    let suggestTimer = null;
    let latestSuggestRequestId = 0;
    let categoryManuallySet = false;

    function resetFormState() {
        expenseForm.reset();
        categoryInput.value = "Auto";
        categoryManuallySet = false;
        if (aiCategoryHint) aiCategoryHint.textContent = "";
        if (smartAddStatus) smartAddStatus.textContent = "";
    }

    categoryInput.addEventListener("change", function () {
        if (categoryInput.value === "Auto") {
            categoryManuallySet = false;
            if (aiCategoryHint) aiCategoryHint.textContent = "AI will choose the category automatically.";
        } else {
            categoryManuallySet = true;
            if (aiCategoryHint) aiCategoryHint.textContent = "";
        }
    });

    descriptionInput.addEventListener("input", function () {
        clearTimeout(suggestTimer);
        if (editingId !== null || categoryManuallySet) return;

        const desc = descriptionInput.value.trim();
        if (desc.length < 3) {
            if (aiCategoryHint) aiCategoryHint.textContent = "";
            return;
        }

        const requestId = ++latestSuggestRequestId;
        if (aiCategoryHint) aiCategoryHint.textContent = "AI is suggesting a category...";

        suggestTimer = setTimeout(async function () {
            try {
                const res = await aiApi.post("/suggest-category", { description: desc });
                if (requestId !== latestSuggestRequestId || editingId !== null || categoryManuallySet) {
                    return;
                }
                categoryInput.value = res.data.category;
                if (aiCategoryHint) {
                    aiCategoryHint.textContent =
                        res.data.source === "ai"
                            ? `AI suggested category: ${res.data.category}`
                            : `Suggested category: ${res.data.category} (offline fallback)`;
                }
            } catch (err) {
                if (requestId !== latestSuggestRequestId) return;
                console.error(err);
                handleAuthError(err);
                if (aiCategoryHint) aiCategoryHint.textContent = "";
            }
        }, 600);
    });

    if (smartAddBtn && smartAddInput) {
        smartAddBtn.addEventListener("click", async function () {
            const text = smartAddInput.value.trim();
            if (!text) {
                if (smartAddStatus) smartAddStatus.textContent = "Enter a short sentence first.";
                return;
            }

            smartAddBtn.disabled = true;
            smartAddBtn.textContent = "Thinking...";
            if (smartAddStatus) smartAddStatus.textContent = "";

            try {
                const res = await aiApi.post("/parse-expense", { text });
                const { amount, description, category } = res.data;

                if (amount !== null) amountInput.value = amount;
                if (description) descriptionInput.value = description;
                categoryInput.value = category || "Auto";
                categoryManuallySet = Boolean(category);
                editingId = null;
                submitBtn.textContent = "Add Expense";

                if (smartAddStatus) {
                    smartAddStatus.textContent = "Filled from your note — review and click Add Expense!";
                }
                if (aiCategoryHint && category) {
                    aiCategoryHint.textContent = `AI suggested category: ${category}`;
                }
                smartAddInput.value = "";
            } catch (err) {
                console.error(err);
                handleAuthError(err);
                if (smartAddStatus) {
                    smartAddStatus.textContent = err.response?.data?.error || "Could not parse note right now.";
                }
            } finally {
                smartAddBtn.disabled = false;
                smartAddBtn.textContent = "Fill with AI";
            }
        });
    }

    if (aiInsightsBtn) {
        aiInsightsBtn.addEventListener("click", async function () {
            aiInsightsBtn.disabled = true;
            aiInsightsBtn.textContent = "Analyzing...";
            if (aiInsightsTips) aiInsightsTips.innerHTML = "";

            try {
                const res = await aiApi.get("/insights");
                if (aiInsightsSummary) {
                    aiInsightsSummary.textContent = res.data.summary;
                }
                if (aiInsightsTips && Array.isArray(res.data.tips)) {
                    for (const tip of res.data.tips) {
                        const li = document.createElement("li");
                        li.textContent = tip;
                        aiInsightsTips.appendChild(li);
                    }
                }
            } catch (err) {
                console.error(err);
                handleAuthError(err);
                if (aiInsightsSummary) {
                    aiInsightsSummary.textContent = err.response?.data?.error || "Could not generate insights right now.";
                }
            } finally {
                aiInsightsBtn.disabled = false;
                aiInsightsBtn.textContent = "Analyze Spending";
            }
        });
    }

    function handleAuthError(err) {
        if (err.response?.status === 401) {
            redirectToLogin();
        }
    }

    async function fetchExpenses() {
        try {
            const res = await api.get("/getexpenses");
            expenses = res.data;
            displayExpenses();
            appContainer.style.display = "block"; // Show app only after verified login
        } catch (err) {
            console.error(err);
            handleAuthError(err);
        }
    }

    const totalSpentEl = document.getElementById("total-spent");
    const expenseCountEl = document.getElementById("expense-count");

    function updateSummary() {
        const total = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
        if (totalSpentEl) {
            totalSpentEl.textContent = `₹${total.toFixed(2)}`;
        }
        if (expenseCountEl) {
            expenseCountEl.textContent = String(expenses.length);
        }
    }

    function displayExpenses() {
        expenseList.innerHTML = "";
        updateSummary();

        if (expenses.length === 0) {
            const empty = document.createElement("li");
            empty.className = "empty-state";
            empty.textContent = "No expenses yet. Add your first expense above.";
            expenseList.appendChild(empty);
            return;
        }

        for (let expense of expenses) {
            const li = document.createElement("li");
            li.className = "expense-item";

            const badge = document.createElement("span");
            const categorySlug = String(expense.category || "other").toLowerCase().replace(/[^a-z0-9]/g, "");
            badge.className = `category-badge cat-${categorySlug}`;
            badge.textContent = expense.category;

            const desc = document.createElement("span");
            desc.className = "expense-description";
            desc.textContent = expense.description;

            const amount = document.createElement("span");
            amount.className = "expense-amount";
            amount.textContent = `₹${Number(expense.amount).toFixed(2)}`;

            const actions = document.createElement("div");
            actions.className = "expense-actions";

            const editBtn = document.createElement("button");
            editBtn.type = "button";
            editBtn.textContent = "Edit";
            editBtn.className = "edit-btn";
            editBtn.addEventListener("click", function () {
                editExpense(expense.id);
            });

            const deleteBtn = document.createElement("button");
            deleteBtn.type = "button";
            deleteBtn.textContent = "Delete";
            deleteBtn.className = "delete-btn";
            deleteBtn.addEventListener("click", function () {
                deleteExpense(expense.id);
            });

            actions.appendChild(editBtn);
            actions.appendChild(deleteBtn);

            li.appendChild(badge);
            li.appendChild(desc);
            li.appendChild(amount);
            li.appendChild(actions);

            expenseList.appendChild(li);
        }
    }

    expenseForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const amount = Number(amountInput.value);
        const description = descriptionInput.value.trim();
        const category = categoryInput.value;

        if (!Number.isFinite(amount) || amount <= 0 || description === "") {
            return;
        }

        const payload = { amount, description, category };

        try {
            if (editingId !== null) {
                const res = await api.put(`/updateexpenses/${editingId}`, payload);
                expenses = expenses.map((expense) =>
                    expense.id === editingId ? res.data : expense
                );
                editingId = null;
                submitBtn.textContent = "Add Expense";
            } else {
                const res = await api.post("/addexpenses", payload);
                expenses.push(res.data);
            }

            displayExpenses();
            resetFormState();
        } catch (err) {
            console.error(err);
            handleAuthError(err);
        }
    });

    async function deleteExpense(id) {
        try {
            await api.delete(`/deleteexpenses/${id}`);
            expenses = expenses.filter((expense) => expense.id !== id);
            displayExpenses();

            if (editingId === id) {
                editingId = null;
                submitBtn.textContent = "Add Expense";
                resetFormState();
            }
        } catch (err) {
            console.error(err);
            handleAuthError(err);
        }
    }

    function editExpense(id) {
        const expense = expenses.find((expense) => expense.id === id);

        if (expense) {
            amountInput.value = expense.amount;
            descriptionInput.value = expense.description;
            categoryInput.value = expense.category;
            categoryManuallySet = true;
            if (aiCategoryHint) aiCategoryHint.textContent = "";
            editingId = id;
            submitBtn.textContent = "Update Expense";
        }
    }

    if (logoutBtn) {
        logoutBtn.addEventListener("click", redirectToLogin);
    }

    fetchExpenses();

    const buyPremiumBtn = document.getElementById("buy-premium-btn");
    const premiumBadge = document.getElementById("premium-badge");

    const purchaseApi = axios.create({
        baseURL: "/purchase",
        headers: {
            Authorization: `Bearer ${authToken}`,
        },
    });

    const headerBar = document.querySelector(".header-bar");
    const leaderboardSection = document.getElementById("leaderboard-section");
    const leaderboardList = document.getElementById("leaderboard-list");

    const premiumApi = axios.create({
        baseURL: "/premium",
        headers: {
            Authorization: `Bearer ${authToken}`,
        },
    });

    function showLeaderboardButton() {
        if (document.getElementById("leaderboard-btn")) return;

        const leaderboardBtn = document.createElement("button");
        leaderboardBtn.type = "button";
        leaderboardBtn.id = "leaderboard-btn";
        leaderboardBtn.textContent = "Show Leaderboard";

        leaderboardBtn.addEventListener("click", async function () {
            try {
                const res = await premiumApi.get("/showLeaderBoard");
                leaderboardList.innerHTML = "";

                for (const [index, entry] of res.data.entries()) {
                    const li = document.createElement("li");
                    li.className = "leaderboard-item";

                    const rank = document.createElement("span");
                    const rankClass = index < 3 ? ` rank-${index + 1}` : "";
                    rank.className = `rank-badge${rankClass}`;
                    rank.textContent = String(index + 1);

                    const name = document.createElement("span");
                    name.className = "leader-name";
                    name.textContent = entry.name;

                    const total = document.createElement("span");
                    total.className = "leader-total";
                    total.textContent = `₹${Number(entry.total_cost).toFixed(2)}`;

                    li.appendChild(rank);
                    li.appendChild(name);
                    li.appendChild(total);
                    leaderboardList.appendChild(li);
                }

                leaderboardSection.style.display = "block";
            } catch (err) {
                console.error(err);
                handleAuthError(err);
            }
        });

        headerBar.insertBefore(leaderboardBtn, logoutBtn);
    }

    function showPremiumUI(isPremium) {
        if (isPremium) {
            buyPremiumBtn.style.display = "none";
            premiumBadge.style.display = "inline-flex";
            showLeaderboardButton();
        } else {
            buyPremiumBtn.style.display = "inline-block";
            premiumBadge.style.display = "none";
            const existingBtn = document.getElementById("leaderboard-btn");
            if (existingBtn) existingBtn.remove();
            leaderboardSection.style.display = "none";
        }
    }

    async function checkPremiumStatus() {
        try {
            const res = await purchaseApi.get("/status");
            showPremiumUI(res.data.isPremium);
        } catch (err) {
            console.error(err);
            handleAuthError(err);
        }
    }

    async function verifyOrder(orderId) {
        const verifyRes = await purchaseApi.post("/verify", { orderId });
        if (verifyRes.data.success) {
            alert("Transaction successful");
        } else {
            alert("TRANSACTION FAILED");
        }
        showPremiumUI(verifyRes.data.isPremium);
    }

    if (buyPremiumBtn) {
        buyPremiumBtn.addEventListener("click", async function () {
            try {
                // 1. Create order on your backend (status: PENDING)
                const res = await purchaseApi.post("/premium");
                const { orderId, paymentSessionId } = res.data;

                // 2. Open Cashfree checkout modal
                const cashfree = Cashfree({ mode: "sandbox" });
                await cashfree.checkout({
                    paymentSessionId,
                    redirectTarget: "_modal",
                });

                // 3. Always verify with backend so order status updates to SUCCESSFUL or FAILED
                await verifyOrder(orderId);
            } catch (err) {
                console.error(err);
                if (err.response?.status === 401) {
                    redirectToLogin();
                    return;
                }
                alert("TRANSACTION FAILED");
            }
        });
    }

    async function handleReturnedOrder(orderId) {
        try {
            await verifyOrder(orderId);
        } catch (err) {
            console.error(err);
            if (err.response?.status === 401) {
                redirectToLogin();
                return;
            }
            alert("TRANSACTION FAILED");
        } finally {
            window.history.replaceState({}, document.title, "/");
        }
    }

    // Handle redirect return (?order_id=...) if Cashfree redirected the tab
    const urlParams = new URLSearchParams(window.location.search);
    const returnedOrderId = urlParams.get("order_id");
    if (returnedOrderId) {
        handleReturnedOrder(returnedOrderId);
    }

    // Call alongside fetchExpenses()
    checkPremiumStatus();
}
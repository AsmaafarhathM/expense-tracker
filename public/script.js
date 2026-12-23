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

    let expenses = [];
    let editingId = null;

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
            expenseForm.reset();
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
                expenseForm.reset();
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

    // Handle redirect return (?order_id=...) if Cashfree redirected the tab
    const urlParams = new URLSearchParams(window.location.search);
    const returnedOrderId = urlParams.get("order_id");
    if (returnedOrderId) {
        verifyOrder(returnedOrderId)
            .catch((err) => {
                console.error(err);
                if (err.response?.status === 401) {
                    redirectToLogin();
                    return;
                }
                alert("TRANSACTION FAILED");
            })
            .finally(() => {
                window.history.replaceState({}, document.title, "/");
            });
    }

    // Call alongside fetchExpenses()
    checkPremiumStatus();
}
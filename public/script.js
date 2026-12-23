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

    function displayExpenses() {
        expenseList.innerHTML = "";

        for (let expense of expenses) {
            const li = document.createElement("li");

            const details = document.createElement("span");
            details.className = "expense-details";
            details.textContent =
                `${expense.amount} - ${expense.category} - ${expense.description}`;

            const deleteBtn = document.createElement("button");
            deleteBtn.textContent = "Delete Expense";
            deleteBtn.className = "delete-btn";
            deleteBtn.addEventListener("click", function () {
                deleteExpense(expense.id);
            });

            const editBtn = document.createElement("button");
            editBtn.textContent = "Edit Expense";
            editBtn.className = "edit-btn";
            editBtn.addEventListener("click", function () {
                editExpense(expense.id);
            });

            li.appendChild(details);
            li.appendChild(deleteBtn);
            li.appendChild(editBtn);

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

    function showPremiumUI(isPremium) {
        if (isPremium) {
            buyPremiumBtn.style.display = "none";
            premiumBadge.style.display = "block";
        } else {
            buyPremiumBtn.style.display = "inline-block";
            premiumBadge.style.display = "none";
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
                const result = await cashfree.checkout({
                    paymentSessionId,
                    redirectTarget: "_modal",
                });

                if (result.error) {
                    alert("TRANSACTION FAILED");
                    return;
                }

                // 3. Verify payment with your backend & update order status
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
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
    // Reusable Axios helper with JWT header
    const makeApi = (baseURL) =>
        axios.create({
            baseURL,
            headers: { Authorization: `Bearer ${authToken}` },
        });

    const expenseApi = makeApi("/expenses");
    const aiApi = makeApi("/ai");
    const purchaseApi = makeApi("/purchase");
    const premiumApi = makeApi("/premium");

    // DOM elements
    const appContainer = document.getElementById("app-container");
    const headerBar = document.querySelector(".header-bar");
    const logoutBtn = document.getElementById("logout-btn");

    const expenseForm = document.getElementById("expense-form");
    const amountInput = document.getElementById("amount");
    const descriptionInput = document.getElementById("description");
    const categoryInput = document.getElementById("category");
    const noteInput = document.getElementById("note");
    const submitBtn = document.getElementById("submit-btn");
    const aiCategoryHint = document.getElementById("ai-category-hint");

    const totalSpentEl = document.getElementById("total-spent");
    const expenseCountEl = document.getElementById("expense-count");
    const expenseList = document.getElementById("expense-list");
    const paginationEl = document.getElementById("pagination");
    const pageInfoEl = document.getElementById("expense-page-info");

    const aiInsightsBtn = document.getElementById("ai-insights-btn");
    const aiInsightsSummary = document.getElementById("ai-insights-summary");
    const aiInsightsTips = document.getElementById("ai-insights-tips");

    const reportTbody = document.getElementById("report-tbody");
    const reportIncomeEl = document.getElementById("report-income");
    const reportExpenseEl = document.getElementById("report-expense");
    const reportSavingsEl = document.getElementById("report-savings");
    const reportFootIncomeEl = document.getElementById("report-foot-income");
    const reportFootExpenseEl = document.getElementById("report-foot-expense");
    const reportPeriodLabelEl = document.getElementById("report-period-label");
    const periodTabs = document.querySelectorAll(".period-tab");
    const downloadBtn = document.getElementById("download-btn");
    const downloadHint = document.getElementById("download-hint");

    const buyPremiumBtn = document.getElementById("buy-premium-btn");
    const premiumBadge = document.getElementById("premium-badge");
    const leaderboardSection = document.getElementById("leaderboard-section");
    const leaderboardList = document.getElementById("leaderboard-list");

    // App state
    const ALLOWED_PAGE_SIZES = [5, 10, 25, 50, 100];
    const rowsPerPageSelect = document.getElementById("rows-per-page");
    const paginationRangeEl = document.getElementById("pagination-range");

    const savedRows = Number(localStorage.getItem("rowsPerPage"));
    let itemsPerPage = ALLOWED_PAGE_SIZES.includes(savedRows) ? savedRows : 10;
    rowsPerPageSelect.value = String(itemsPerPage);

    let expenses = [];
    let editingId = null;
    let currentPage = 1;
    let activeReportPeriod = "all";
    let isPremium = false;
    let categoryManuallySet = false;
    let suggestTimer = null;

    rowsPerPageSelect.addEventListener("change", () => {
        const chosen = Number(rowsPerPageSelect.value);
        itemsPerPage = ALLOWED_PAGE_SIZES.includes(chosen) ? chosen : 10;
        localStorage.setItem("rowsPerPage", String(itemsPerPage));
        currentPage = 1;
        displayExpenses();
    });

    function handleAuthError(err) {
        if (err.response?.status === 401) redirectToLogin();
    }

    function makeEl(tag, text, className = "") {
        const el = document.createElement(tag);
        el.textContent = text;
        if (className) el.className = className;
        return el;
    }

    function formatDate(rawDate) {
        return new Date(rawDate || Date.now()).toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
        });
    }

    function isIncome(item) {
        const cat = (item.category || "").toLowerCase();
        const desc = (item.description || "").toLowerCase();
        return cat === "salary" || cat === "income" || (cat === "other" && /salary|income|stipend/.test(desc));
    }

    function resetForm() {
        expenseForm.reset();
        categoryInput.value = "Auto";
        categoryManuallySet = false;
        aiCategoryHint.textContent = "";
        editingId = null;
        submitBtn.textContent = "Add Expense";
    }

    // --- AI Auto-Category ---
    categoryInput.addEventListener("change", () => {
        categoryManuallySet = categoryInput.value !== "Auto";
        aiCategoryHint.textContent = categoryManuallySet ? "" : "AI will choose the category automatically.";
    });

    descriptionInput.addEventListener("input", () => {
        clearTimeout(suggestTimer);
        if (editingId !== null || categoryManuallySet) return;

        const desc = descriptionInput.value.trim();
        if (desc.length < 3) {
            aiCategoryHint.textContent = "";
            return;
        }

        aiCategoryHint.textContent = "AI is suggesting a category...";
        suggestTimer = setTimeout(async () => {
            try {
                const res = await aiApi.post("/suggest-category", { description: desc });
                if (descriptionInput.value.trim() !== desc || editingId !== null || categoryManuallySet) return;

                categoryInput.value = res.data.category;
                aiCategoryHint.textContent =
                    res.data.source === "ai"
                        ? `AI suggested category: ${res.data.category}`
                        : `Suggested category: ${res.data.category}`;
            } catch (err) {
                console.error(err);
                handleAuthError(err);
                aiCategoryHint.textContent = "";
            }
        }, 600);
    });

    // --- AI Spending Insights ---
    aiInsightsBtn.addEventListener("click", async () => {
        aiInsightsBtn.disabled = true;
        aiInsightsBtn.textContent = "Analyzing...";
        aiInsightsTips.innerHTML = "";

        try {
            const res = await aiApi.get("/insights");
            aiInsightsSummary.textContent = res.data.summary;
            for (const tip of res.data.tips || []) {
                aiInsightsTips.appendChild(makeEl("li", tip));
            }
        } catch (err) {
            console.error(err);
            handleAuthError(err);
            aiInsightsSummary.textContent = err.response?.data?.error || "Could not generate insights.";
        } finally {
            aiInsightsBtn.disabled = false;
            aiInsightsBtn.textContent = "Analyze Spending";
        }
    });

    // --- Summary & Expense List (with 10-per-page pagination) ---
    function updateSummary() {
        const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
        totalSpentEl.textContent = `₹${total.toFixed(2)}`;
        expenseCountEl.textContent = String(expenses.length);
    }

    function addPageButton(label, page, disabled, isActive) {
        const btn = makeEl("button", label, `page-btn${isActive ? " active" : ""}`);
        btn.type = "button";
        btn.disabled = disabled;
        btn.addEventListener("click", () => {
            currentPage = page;
            displayExpenses();
        });
        paginationEl.appendChild(btn);
    }

    function renderPagination(totalPages, start, end) {
        paginationEl.innerHTML = "";
        if (expenses.length === 0) {
            pageInfoEl.textContent = "";
            paginationRangeEl.textContent = "0 of 0";
            return;
        }

        pageInfoEl.textContent = `Page ${currentPage} of ${totalPages}`;
        paginationRangeEl.textContent = `${start + 1}-${end} of ${expenses.length}`;

        addPageButton("<", currentPage - 1, currentPage === 1, false);

        // Always show page 1, current page, and last page
        const pages = [...new Set([1, currentPage, totalPages])].sort((a, b) => a - b);
        for (let i = 0; i < pages.length; i++) {
            if (i > 0 && pages[i] - pages[i - 1] > 1) {
                paginationEl.appendChild(makeEl("span", "...", "page-dots"));
            }
            const p = pages[i];
            addPageButton(String(p), p, false, p === currentPage);
        }

        addPageButton(">", currentPage + 1, currentPage === totalPages, false);
    }

    function displayExpenses() {
        expenseList.innerHTML = "";
        updateSummary();
        renderReport();

        const totalPages = Math.max(1, Math.ceil(expenses.length / itemsPerPage));
        if (currentPage > totalPages) currentPage = totalPages;

        if (expenses.length === 0) {
            expenseList.appendChild(makeEl("li", "No expenses yet. Add your first expense above.", "empty-state"));
            renderPagination(totalPages, 0, 0);
            return;
        }

        const start = (currentPage - 1) * itemsPerPage;
        const end = Math.min(start + itemsPerPage, expenses.length);
        for (const expense of expenses.slice(start, end)) {
            const li = makeEl("li", "", "expense-item");
            const slug = (expense.category || "other").toLowerCase().replace(/[^a-z0-9]/g, "");

            const actions = makeEl("div", "", "expense-actions");
            const editBtn = makeEl("button", "Edit", "edit-btn");
            editBtn.type = "button";
            editBtn.addEventListener("click", () => startEdit(expense));

            const deleteBtn = makeEl("button", "Delete", "delete-btn");
            deleteBtn.type = "button";
            deleteBtn.addEventListener("click", () => deleteExpense(expense.id));

            actions.append(editBtn, deleteBtn);
            const textWrap = makeEl("div", "", "expense-text-wrap");
            textWrap.append(makeEl("span", expense.description, "expense-description"));
            if (expense.note) {
                textWrap.append(makeEl("span", expense.note, "expense-note"));
            }

            li.append(
                makeEl("span", expense.category, `category-badge cat-${slug}`),
                textWrap,
                makeEl("span", `₹${Number(expense.amount).toFixed(2)}`, "expense-amount"),
                actions
            );
            expenseList.appendChild(li);
        }

        renderPagination(totalPages, start, end);
    }

    // --- Day-to-Day Financial Report & CSV Download ---
    function getFilteredEntries() {
        if (activeReportPeriod === "all") return expenses;

        const now = new Date();
        const weekAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);

        return expenses.filter((item) => {
            const d = new Date(item.createdAt);
            if (activeReportPeriod === "daily") return d.toDateString() === now.toDateString();
            if (activeReportPeriod === "weekly") return d >= weekAgo && d <= now;
            if (activeReportPeriod === "monthly") {
                return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
            }
            return true;
        });
    }

    function renderReport() {
        const items = getFilteredEntries();
        reportTbody.innerHTML = "";
        reportPeriodLabelEl.textContent = activeReportPeriod[0].toUpperCase() + activeReportPeriod.slice(1);

        let income = 0;
        let expense = 0;

        if (items.length === 0) {
            const tr = document.createElement("tr");
            const td = makeEl("td", `No records for this ${activeReportPeriod} period.`, "report-empty");
            td.colSpan = 5;
            tr.appendChild(td);
            reportTbody.appendChild(tr);
        }

        for (const item of items) {
            const amount = Number(item.amount);
            const incomeItem = isIncome(item);
            if (incomeItem) income += amount;
            else expense += amount;

            const tr = document.createElement("tr");
            tr.append(
                makeEl("td", formatDate(item.createdAt)),
                makeEl("td", item.description),
                makeEl("td", incomeItem && item.category === "Other" ? "Income" : item.category),
                makeEl("td", incomeItem ? `₹${amount.toFixed(2)}` : "-", "num-col income-text"),
                makeEl("td", incomeItem ? "-" : `₹${amount.toFixed(2)}`, "num-col expense-text")
            );
            reportTbody.appendChild(tr);
        }

        const savings = income - expense;
        reportIncomeEl.textContent = `₹${income.toFixed(2)}`;
        reportExpenseEl.textContent = `₹${expense.toFixed(2)}`;
        reportSavingsEl.textContent = `${savings < 0 ? "-" : ""}₹${Math.abs(savings).toFixed(2)}`;
        reportSavingsEl.className = `stat-value ${savings < 0 ? "expense-text" : "income-text"}`;
        reportFootIncomeEl.textContent = `₹${income.toFixed(2)}`;
        reportFootExpenseEl.textContent = `₹${expense.toFixed(2)}`;
    }

    function downloadCsv() {
        if (!isPremium) return;

        const safe = (v) => {
            const s = String(v ?? "");
            const prefixed = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
            return `"${prefixed.replace(/"/g, '""')}"`;
        };

        const lines = ["Date,Description,Category,Income,Expense"];
        for (const item of getFilteredEntries()) {
            const amount = Number(item.amount).toFixed(2);
            const incomeItem = isIncome(item);
            lines.push([
                safe(formatDate(item.createdAt)),
                safe(item.description),
                safe(incomeItem && item.category === "Other" ? "Income" : item.category),
                incomeItem ? amount : "",
                incomeItem ? "" : amount,
            ].join(","));
        }

        const blob = new Blob([lines.join("\n")], { type: "text/csv" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = `expense-report-${activeReportPeriod}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
    }

    for (const tab of periodTabs) {
        tab.addEventListener("click", () => {
            activeReportPeriod = tab.dataset.period;
            for (const btn of periodTabs) {
                btn.classList.toggle("active", btn === tab);
                btn.setAttribute("aria-selected", String(btn === tab));
            }
            renderReport();
        });
    }

    downloadBtn.addEventListener("click", downloadCsv);

    // --- Expense CRUD ---
    async function fetchExpenses() {
        try {
            const res = await expenseApi.get("/getexpenses");
            expenses = res.data;
            displayExpenses();
            appContainer.style.display = "block";
        } catch (err) {
            console.error(err);
            handleAuthError(err);
        }
    }

    expenseForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const amount = Number(amountInput.value);
        const description = descriptionInput.value.trim();
        const category = categoryInput.value;
        const note = noteInput.value.trim();

        if (!Number.isFinite(amount) || amount <= 0 || !description) return;

        try {
            const payload = { amount, description, category, note };
            if (editingId !== null) {
                const res = await expenseApi.put(`/updateexpenses/${editingId}`, payload);
                expenses = expenses.map((e) => (e.id === editingId ? res.data : e));
            } else {
                const res = await expenseApi.post("/addexpenses", payload);
                expenses.push(res.data);
                currentPage = Math.ceil(expenses.length / itemsPerPage);
            }

            displayExpenses();
            resetForm();
            switchView("expenses");
        } catch (err) {
            console.error(err);
            handleAuthError(err);
        }
    });

    async function deleteExpense(id) {
        try {
            await expenseApi.delete(`/deleteexpenses/${id}`);
            expenses = expenses.filter((e) => e.id !== id);
            displayExpenses();
            if (editingId === id) resetForm();
        } catch (err) {
            console.error(err);
            handleAuthError(err);
        }
    }

    function startEdit(expense) {
        amountInput.value = expense.amount;
        descriptionInput.value = expense.description;
        categoryInput.value = expense.category;
        noteInput.value = expense.note || "";
        categoryManuallySet = true;
        aiCategoryHint.textContent = "";
        editingId = expense.id;
        submitBtn.textContent = "Update Expense";
    }

    // --- Dashboard View Tabs ---
    const viewTabs = document.querySelectorAll(".view-tab");
    const leaderboardTab = document.getElementById("leaderboard-tab");
    const viewPanels = {
        expenses: document.getElementById("expenses-section"),
        report: document.getElementById("report-section"),
        insights: document.getElementById("insights-section"),
        leaderboard: leaderboardSection,
    };

    function switchView(name) {
        for (const tab of viewTabs) {
            const active = tab.dataset.view === name;
            tab.classList.toggle("active", active);
            tab.setAttribute("aria-selected", String(active));
        }
        for (const [key, panel] of Object.entries(viewPanels)) {
            panel.classList.toggle("active", key === name);
        }
        if (name === "leaderboard" && isPremium) {
            loadLeaderboard();
        }
    }

    for (const tab of viewTabs) {
        tab.addEventListener("click", () => switchView(tab.dataset.view));
    }

    // --- Premium, Cashfree & Leaderboard ---
    async function loadLeaderboard() {
        try {
            const res = await premiumApi.get("/showLeaderBoard");
            leaderboardList.innerHTML = "";

            for (const [index, entry] of res.data.entries()) {
                const li = makeEl("li", "", "leaderboard-item");
                const rankClass = index < 3 ? ` rank-${index + 1}` : "";
                li.append(
                    makeEl("span", String(index + 1), `rank-badge${rankClass}`),
                    makeEl("span", entry.name, "leader-name"),
                    makeEl("span", `₹${Number(entry.total_cost).toFixed(2)}`, "leader-total")
                );
                leaderboardList.appendChild(li);
            }
        } catch (err) {
            console.error(err);
            handleAuthError(err);
        }
    }

    function showLeaderboardButton() {
        if (document.getElementById("leaderboard-btn")) return;

        const btn = makeEl("button", "Show Leaderboard");
        btn.type = "button";
        btn.id = "leaderboard-btn";
        btn.addEventListener("click", () => switchView("leaderboard"));

        headerBar.insertBefore(btn, logoutBtn);
    }

    function showPremiumUI(premium) {
        isPremium = Boolean(premium);
        buyPremiumBtn.style.display = isPremium ? "none" : "inline-block";
        premiumBadge.style.display = isPremium ? "inline-flex" : "none";
        leaderboardTab.style.display = isPremium ? "inline-flex" : "none";
        downloadBtn.disabled = !isPremium;
        downloadBtn.title = isPremium ? "Download report as CSV" : "Buy Premium Membership to download reports";
        downloadHint.textContent = isPremium ? "CSV ready" : "Premium feature";

        if (isPremium) {
            showLeaderboardButton();
        } else {
            document.getElementById("leaderboard-btn")?.remove();
            if (leaderboardSection.classList.contains("active")) switchView("expenses");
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
        const res = await purchaseApi.post("/verify", { orderId });
        alert(res.data.success ? "Transaction successful" : "TRANSACTION FAILED");
        showPremiumUI(res.data.isPremium);
    }

    buyPremiumBtn.addEventListener("click", async () => {
        try {
            const res = await purchaseApi.post("/premium");
            const { orderId, paymentSessionId, cashfreeMode } = res.data;

            const cashfree = Cashfree({ mode: cashfreeMode || "sandbox" });
            await cashfree.checkout({ paymentSessionId, redirectTarget: "_modal" });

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

    logoutBtn.addEventListener("click", redirectToLogin);

    const returnedOrderId = new URLSearchParams(window.location.search).get("order_id");
    if (returnedOrderId) handleReturnedOrder(returnedOrderId);

    fetchExpenses();
    checkPremiumStatus();
}

const expenseForm = document.getElementById("expense-form");
const amountInput = document.getElementById("amount");
const descriptionInput = document.getElementById("description");
const categoryInput = document.getElementById("category");
const expenseList = document.getElementById("expense-list");
const submitBtn = document.getElementById("submit-btn");

const API_URL = "/expenses";

let expenses = [];
let editingId = null;

// Load expenses from backend on page load / refresh
async function fetchExpenses() {
    try {
        const res = await fetch(API_URL);
        if (!res.ok) throw new Error("Failed to fetch expenses");
        expenses = await res.json();
        displayExpenses();
    } catch (err) {
        console.error(err);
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

// Create or update expense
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
            const res = await fetch(`${API_URL}/${editingId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            if (!res.ok) throw new Error("Failed to update expense");

            const updated = await res.json();
            expenses = expenses.map((expense) =>
                expense.id === editingId ? updated : expense
            );

            editingId = null;
            submitBtn.textContent = "Add Expense";
        } else {
            const res = await fetch(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            if (!res.ok) throw new Error("Failed to create expense");

            const created = await res.json();
            expenses.push(created);
        }

        displayExpenses();
        expenseForm.reset();
    } catch (err) {
        console.error(err);
    }
});

// Delete expense
async function deleteExpense(id) {
    try {
        const res = await fetch(`${API_URL}/${id}`, {
            method: "DELETE",
        });
        if (!res.ok) throw new Error("Failed to delete expense");

        expenses = expenses.filter((expense) => expense.id !== id);
        displayExpenses();

        if (editingId === id) {
            editingId = null;
            submitBtn.textContent = "Add Expense";
            expenseForm.reset();
        }
    } catch (err) {
        console.error(err);
    }
}

// Populate form for editing (Bonus)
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

fetchExpenses();
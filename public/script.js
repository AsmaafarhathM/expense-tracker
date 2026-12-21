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
        const res = await axios.get(API_URL);
        expenses = res.data;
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
            const res = await axios.put(`${API_URL}/${editingId}`, payload);
            const updated = res.data;
            expenses = expenses.map((expense) =>
                expense.id === editingId ? updated : expense
            );

            editingId = null;
            submitBtn.textContent = "Add Expense";
        } else {
            const res = await axios.post(API_URL, payload);
            const created = res.data;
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
        await axios.delete(`${API_URL}/${id}`);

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
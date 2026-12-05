
// Selecting HTML elements

const expenseForm = document.getElementById("expense-form");
const amountInput = document.getElementById("amount");
const descriptionInput = document.getElementById("description");
const categoryInput = document.getElementById("category");
const expenseList = document.getElementById("expense-list");
const submitBtn = document.getElementById("submit-btn");

// Get existing expenses from localStorage

let expenses = JSON.parse(localStorage.getItem("expenses")) || [];

let editingId = null;


// Save expenses to localStorage

function saveToLocalStorage() {
    localStorage.setItem("expenses", JSON.stringify(expenses));
}


// Display expenses

function displayExpenses() {

    expenseList.innerHTML = "";

    for (let expense of expenses) {

        const li = document.createElement("li");

        const details = document.createElement("span");
        details.className = "expense-details";

        details.textContent =
            `${expense.amount} - ${expense.category} - ${expense.description}`;

        // Delete button

        const deleteBtn = document.createElement("button");
        deleteBtn.textContent = "Delete Expense";
        deleteBtn.className = "delete-btn";

        deleteBtn.addEventListener("click", function () {
            deleteExpense(expense.id);
        });

        // Edit button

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


// Add or update expense

expenseForm.addEventListener("submit", function (event) {

    event.preventDefault();

    const amount = amountInput.value;
    const description = descriptionInput.value.trim();
    const category = categoryInput.value;

    if (Number(amount) <= 0 || description === "") {
        return;
    }

    if (editingId !== null) {

        // Update existing expense

        expenses = expenses.map(function (expense) {

            if (expense.id === editingId) {
                return {
                    ...expense,
                    amount: amount,
                    description: description,
                    category: category
                };
            }

            return expense;
        });

        editingId = null;
        submitBtn.textContent = "Add Expense";

    } else {

        // Create new expense

        const expense = {
            id: Date.now(),
            amount: amount,
            description: description,
            category: category
        };

        expenses.push(expense);
    }

    saveToLocalStorage();

    displayExpenses();

    expenseForm.reset();

});


// Delete expense

function deleteExpense(id) {

    expenses = expenses.filter(function (expense) {
        return expense.id !== id;
    });

    saveToLocalStorage();

    displayExpenses();

    if (editingId === id) {
        editingId = null;
        submitBtn.textContent = "Add Expense";
        expenseForm.reset();
    }
}


// Edit expense

function editExpense(id) {

    const expense = expenses.find(function (expense) {
        return expense.id === id;
    });

    if (expense) {

        amountInput.value = expense.amount;
        descriptionInput.value = expense.description;
        categoryInput.value = expense.category;

        editingId = id;

        submitBtn.textContent = "Update Expense";
    }
}


// Display saved expenses when page loads

displayExpenses();

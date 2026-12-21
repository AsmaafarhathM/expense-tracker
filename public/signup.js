const signupForm = document.getElementById("signup-form");
const nameInput = document.getElementById("name");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const message = document.getElementById("message");

signupForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    message.textContent = "";
    message.style.color = "";

    const payload = {
        name: nameInput.value.trim(),
        email: emailInput.value.trim(),
        password: passwordInput.value,
    };

    try {
        await axios.post("/user/signup", payload);

        message.textContent = "Account created successfully!";
        message.style.color = "#16a34a";
        signupForm.reset();

        // Optional: redirect to another page after signup
        // window.location.href = "/";
    } catch (err) {
        console.error(err);
        message.textContent = err.response?.data?.error || "Something went wrong. Please try again.";
        message.style.color = "#dc2626";
    }
});
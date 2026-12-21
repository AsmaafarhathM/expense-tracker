const loginForm = document.getElementById("login-form");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const message = document.getElementById("message");

loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    message.textContent = "";
    message.style.color = "";

    const payload = {
        email: emailInput.value.trim(),
        password: passwordInput.value,
    };

    try {
        const res = await axios.post("/user/login", payload);

        localStorage.setItem("token", res.data.token);

        message.textContent = res.data.message || "User login successful";
        message.style.color = "#16a34a";
        loginForm.reset();

        // Redirect to expense tracker page
        window.location.href = "/";
    } catch (err) {
        console.error(err);
        message.textContent = err.response?.data?.error || "Something went wrong. Please try again.";
        message.style.color = "#dc2626";
    }
});
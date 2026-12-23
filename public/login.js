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


const forgotPasswordBtn = document.getElementById("forgot-password-btn");
const forgotPasswordForm = document.getElementById("forgot-password-form");
const forgotEmailInput = document.getElementById("forgot-email");
const backToLoginBtn = document.getElementById("back-to-login-btn");
const sendResetBtn = document.getElementById("send-reset-btn");

forgotPasswordBtn.addEventListener("click", function () {
    loginForm.style.display = "none";
    forgotPasswordBtn.style.display = "none";
    forgotPasswordForm.style.display = "flex";
    message.textContent = "";
});

backToLoginBtn.addEventListener("click", function () {
    forgotPasswordForm.style.display = "none";
    loginForm.style.display = "flex";
    forgotPasswordBtn.style.display = "inline-block";
    message.textContent = "";
});

forgotPasswordForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    message.textContent = "";
    message.style.color = "";
    sendResetBtn.disabled = true;
    sendResetBtn.textContent = "Sending...";

    try {
        const res = await axios.post("/password/forgotpassword", {
            email: forgotEmailInput.value.trim(),
        });

        message.textContent = res.data.message || "Email sent successfully!";
        message.style.color = "#16a34a";
        forgotPasswordForm.reset();
    } catch (err) {
        console.error(err);
        message.textContent = err.response?.data?.error || "Failed to send email.";
        message.style.color = "#dc2626";
    } finally {
        sendResetBtn.disabled = false;
        sendResetBtn.textContent = "Send Reset Email";
    }
});
const resetForm = document.getElementById("reset-password-form");
const newPasswordInput = document.getElementById("new-password");
const confirmPasswordInput = document.getElementById("confirm-password");
const resetBtn = document.getElementById("reset-btn");
const message = document.getElementById("message");

// Extract UUID from /password/resetpassword/<uuid>
const resetId = window.location.pathname.split("/").pop();

resetForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    message.textContent = "";
    message.style.color = "";

    const password = newPasswordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    if (password !== confirmPassword) {
        message.textContent = "Passwords do not match.";
        message.style.color = "#dc2626";
        return;
    }

    resetBtn.disabled = true;
    resetBtn.textContent = "Updating...";

    try {
        const res = await axios.post(`/password/updatepassword/${resetId}`, {
            password,
        });

        message.textContent = res.data.message || "Password updated successfully!";
        message.style.color = "#16a34a";
        resetForm.reset();

        setTimeout(() => {
            window.location.href = "/user/login";
        }, 1500);
    } catch (err) {
        console.error(err);
        message.textContent = err.response?.data?.error || "Failed to update password.";
        message.style.color = "#dc2626";
    } finally {
        resetBtn.disabled = false;
        resetBtn.textContent = "Update Password";
    }
});
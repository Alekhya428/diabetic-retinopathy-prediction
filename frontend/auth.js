
const API_BASE = "http://127.0.0.1:5000/api/auth";

document.addEventListener("DOMContentLoaded", () => {
    const loginForm = document.getElementById("loginForm");
    const registerForm = document.getElementById("registerForm");
    const message = document.getElementById("authMessage");
    const loginTab = document.getElementById("loginTab");
    const registerTab = document.getElementById("registerTab");

    function showMessage(text, type = "info") {
        if (!message) return;

        message.textContent = text;
        message.className = `auth-message ${type}`;
        message.setAttribute("role", "status");
    }

    async function postJSON(endpoint, payload) {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || data.error || "Something went wrong.");
        }

        return data;
    }

    function switchTab(tab) {
        const showLogin = tab === "login";

        if (loginForm) loginForm.hidden = !showLogin;
        if (registerForm) registerForm.hidden = showLogin;

        if (loginTab) {
            loginTab.classList.toggle("active", showLogin);
            loginTab.setAttribute("aria-selected", String(showLogin));
        }

        if (registerTab) {
            registerTab.classList.toggle("active", !showLogin);
            registerTab.setAttribute("aria-selected", String(!showLogin));
        }

        showMessage("");
    }

    if (loginTab) {
        loginTab.addEventListener("click", () => switchTab("login"));
    }

    if (registerTab) {
        registerTab.addEventListener("click", () => switchTab("register"));
    }

    if (loginForm) {
        loginForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const email = document.getElementById("loginEmail").value.trim();
            const password = document.getElementById("loginPassword").value;
            const submitButton = loginForm.querySelector('[type="submit"]');

            try {
                if (submitButton) submitButton.disabled = true;

                showMessage("Signing you in...", "info");

                const data = await postJSON("/login", { email, password });

                // Store only basic profile information, never the password.
                sessionStorage.setItem("drishtiUser", JSON.stringify(data.user));

                showMessage("Login successful! Opening your dashboard...", "success");

                window.location.href = "index.html";
            } catch (error) {
                showMessage(error.message, "error");
            } finally {
                if (submitButton) submitButton.disabled = false;
            }
        });
    }

    if (registerForm) {
        registerForm.addEventListener("submit", async (event) => {
            event.preventDefault();

            const name = document.getElementById("registerName").value.trim();
            const email = document.getElementById("registerEmail").value.trim();
            const password = document.getElementById("registerPassword").value;
            const submitButton = registerForm.querySelector('[type="submit"]');

            try {
                if (submitButton) submitButton.disabled = true;

                showMessage("Creating your account...", "info");

                const data = await postJSON("/register", {
                    name,
                    email,
                    password
                });

                showMessage(
                    data.message + " Switching to login...",
                    "success"
                );

                registerForm.reset();
                switchTab("login");

                const emailField = document.getElementById("loginEmail");
                if (emailField) emailField.value = email;

                showMessage(data.message + " You can now log in.", "success");
            } catch (error) {
                showMessage(error.message, "error");
            } finally {
                if (submitButton) submitButton.disabled = false;
            }
        });
    }

const forgotToggle = document.getElementById("forgotPasswordToggle");
const forgotForm = document.getElementById("forgotPasswordForm");
const forgotMessage = document.getElementById("forgotPasswordMessage");

if (forgotToggle && forgotForm) {
    forgotToggle.addEventListener("click", () => {
        forgotForm.hidden = !forgotForm.hidden;

        const loginEmail = document.getElementById("loginEmail");
        const forgotEmail = document.getElementById("forgotEmail");

        if (!forgotForm.hidden && loginEmail && forgotEmail) {
            forgotEmail.value = loginEmail.value.trim();
        }
    });
}

if (forgotForm) {
    forgotForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const email = document.getElementById("forgotEmail").value.trim();
        const submitButton = forgotForm.querySelector('[type="submit"]');

        try {
            if (submitButton) submitButton.disabled = true;

            if (forgotMessage) {
                forgotMessage.textContent = "Requesting password-reset instructions...";
            }

            const data = await postJSON("/forgot-password", { email });

            if (forgotMessage) {
                forgotMessage.textContent = data.message;
                forgotMessage.className = "auth-message success";
            }
        } catch (error) {
            if (forgotMessage) {
                forgotMessage.textContent = error.message;
                forgotMessage.className = "auth-message error";
            }
        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    });
}

});

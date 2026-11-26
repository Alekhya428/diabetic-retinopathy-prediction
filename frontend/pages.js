"use strict";

const DRISHTI_KEYS = {
    profile: "drishtiProfile",
    history: "drishtiHistory",
    latest: "drishtiLatestResult",
    theme: "drishtiTheme",
    motion: "drishtiReduceMotion"
};

function readLocal(key, fallback) {
    try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
    } catch (error) {
        return fallback;
    }
}

function writeLocal(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
}

function safeText(value) {
    return String(value ?? "");
}

// ---------- Profile ----------

const profileForm = document.getElementById("profileForm");

if (profileForm) {
    const profile = readLocal(DRISHTI_KEYS.profile, {});

    document.getElementById("profileName").value = profile.name || "";
    document.getElementById("profileEmail").value = profile.email || "";

    profileForm.addEventListener("submit", function (event) {
        event.preventDefault();

        const updatedProfile = {
            name: document.getElementById("profileName").value.trim(),
            email: document.getElementById("profileEmail").value.trim()
        };

        try {
            writeLocal(DRISHTI_KEYS.profile, updatedProfile);
            document.getElementById("profileMessage").textContent =
                "Profile saved in this browser.";
        } catch (error) {
            document.getElementById("profileMessage").textContent =
                "Unable to save profile data in this browser.";
        }
    });
}

// ---------- Login/Register tabs ----------

const loginTab = document.getElementById("loginTab");
const registerTab = document.getElementById("registerTab");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

function showAuthTab(tab) {
    if (!loginForm || !registerForm) return;

    const isLogin = tab === "login";

    loginForm.classList.toggle("hidden", !isLogin);
    registerForm.classList.toggle("hidden", isLogin);

    loginTab?.classList.toggle("btn-primary", isLogin);
    loginTab?.classList.toggle("btn-outline", !isLogin);

    registerTab?.classList.toggle("btn-primary", !isLogin);
    registerTab?.classList.toggle("btn-outline", isLogin);
}

loginTab?.addEventListener("click", () => showAuthTab("login"));
registerTab?.addEventListener("click", () => showAuthTab("register"));

function showAuthNotice(event) {
    event.preventDefault();

    const message = document.getElementById("authMessage");

    if (message) {
        message.textContent =
            "Authentication is not connected yet. No account was created or signed in.";
    }
}

loginForm?.addEventListener("submit", showAuthNotice);
registerForm?.addEventListener("submit", showAuthNotice);

// ---------- Contact form ----------

const contactForm = document.getElementById("contactForm");

contactForm?.addEventListener("submit", function (event) {
    event.preventDefault();

    const name = document.getElementById("contactName").value.trim();
    const email = document.getElementById("contactEmail").value.trim();
    const subject = document.getElementById("contactSubject").value.trim();
    const message = document.getElementById("contactMessage").value.trim();

    const emailBody =
        `Name: ${name}\nEmail: ${email}\n\n${message}`;

    const mailto =
        `mailto:?subject=${encodeURIComponent(subject)}` +
        `&body=${encodeURIComponent(emailBody)}`;

    document.getElementById("contactStatus").textContent =
        "Your email application will open if one is configured. The website itself does not send this message.";

    window.location.href = mailto;
});

// ---------- Settings ----------

const themeSelect = document.getElementById("themeSelect");
const reduceMotion = document.getElementById("reduceMotion");

function applyMotionPreference(enabled) {
    document.documentElement.style.scrollBehavior =
        enabled ? "auto" : "smooth";
}

if (themeSelect) {
    themeSelect.value = readLocal(DRISHTI_KEYS.theme, "light");
    document.documentElement.dataset.theme = themeSelect.value;

    themeSelect.addEventListener("change", function () {
        writeLocal(DRISHTI_KEYS.theme, themeSelect.value);
        document.documentElement.dataset.theme = themeSelect.value;

        // Dark theme will be styled in the next design pass.
        document.getElementById("settingsMessage").textContent =
            themeSelect.value === "dark"
                ? "Dark preference saved. Dark styling will be enabled in the next design pass."
                : "Light theme selected.";
    });
}

if (reduceMotion) {
    reduceMotion.checked = readLocal(DRISHTI_KEYS.motion, false);
    applyMotionPreference(reduceMotion.checked);
    document.documentElement.dataset.reduceMotion =
    reduceMotion.checked ? "true" : "false";

    reduceMotion.addEventListener("change", function () {
        writeLocal(DRISHTI_KEYS.motion, reduceMotion.checked);
        applyMotionPreference(reduceMotion.checked);
        document.documentElement.dataset.reduceMotion =
    reduceMotion.checked ? "true" : "false";
    });
}

document.getElementById("clearLocalData")?.addEventListener("click", function () {
    const confirmed = window.confirm(
        "Clear the saved profile and analysis history from this browser? This cannot be undone."
    );

    if (!confirmed) return;

    localStorage.removeItem(DRISHTI_KEYS.profile);
    localStorage.removeItem(DRISHTI_KEYS.history);
    localStorage.removeItem(DRISHTI_KEYS.latest);

    document.getElementById("settingsMessage").textContent =
        "Local profile and analysis history have been cleared.";
});

// ---------- History ----------

const historyRows = document.getElementById("historyRows");

function renderHistory() {
    if (!historyRows) return;

    const records = readLocal(DRISHTI_KEYS.history, []);

    historyRows.replaceChildren();

    if (!Array.isArray(records) || records.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 4;
        cell.textContent = "No saved analyses yet. Analyze an image to begin.";
        row.appendChild(cell);
        historyRows.appendChild(row);
        return;
    }

    records.forEach(function (record) {
        const row = document.createElement("tr");

        const dateCell = document.createElement("td");
        const imageCell = document.createElement("td");
        const labelCell = document.createElement("td");
        const confidenceCell = document.createElement("td");

        dateCell.textContent = record.date || "Date unavailable";
        imageCell.textContent = record.filename || "Retinal image";
        labelCell.textContent = record.label || "Unavailable";

        const confidence = Number(record.confidence);
        confidenceCell.textContent = Number.isFinite(confidence)
            ? `${confidence.toFixed(2)}%`
            : "—";

        row.append(dateCell, imageCell, labelCell, confidenceCell);
        historyRows.appendChild(row);
    });
}

renderHistory();

document.getElementById("clearHistoryButton")?.addEventListener("click", function () {
    const confirmed = window.confirm("Clear all locally saved analysis history?");

    if (!confirmed) return;

    localStorage.removeItem(DRISHTI_KEYS.history);
    renderHistory();
});

// ---------- Results ----------

const resultLabel = document.getElementById("resultLabel");

if (resultLabel) {
    const result = readLocal(DRISHTI_KEYS.latest, null);

    if (result) {
        resultLabel.textContent = safeText(result.label || "Prediction available");

        document.getElementById("resultDescription").textContent =
            "This is the saved output from the model, not a clinical diagnosis.";

        const confidence = Number(result.confidence);

        document.getElementById("resultConfidence").textContent =
            Number.isFinite(confidence) ? `${confidence.toFixed(2)}%` : "—";

        if (result.imageData) {
            const image = document.getElementById("resultImage");
            image.src = result.imageData;
            image.classList.remove("hidden");
            document.getElementById("noResultImage").classList.add("hidden");
        }

        const probabilityContainer =
            document.getElementById("resultProbabilities");

        probabilityContainer.replaceChildren();

        if (result.probabilities &&
            typeof result.probabilities === "object") {

            Object.entries(result.probabilities).forEach(function ([label, value]) {
                const numericValue = Number(value);
                if (!Number.isFinite(numericValue)) return;

                const wrapper = document.createElement("div");
                wrapper.style.marginBottom = "15px";

                const heading = document.createElement("div");
                heading.style.display = "flex";
                heading.style.justifyContent = "space-between";
                heading.style.gap = "10px";

                const name = document.createElement("span");
                name.textContent = label;

                const score = document.createElement("span");
                score.textContent = `${numericValue.toFixed(2)}%`;

                const track = document.createElement("div");
                track.style.height = "8px";
                track.style.marginTop = "7px";
                track.style.background = "#eee9e4";
                track.style.borderRadius = "999px";
                track.style.overflow = "hidden";

                const bar = document.createElement("div");
                bar.style.height = "100%";
                bar.style.width = `${Math.max(0, Math.min(100, numericValue))}%`;
                bar.style.background = "#fa6657";
                bar.style.borderRadius = "999px";

                heading.append(name, score);
                track.appendChild(bar);
                wrapper.append(heading, track);
                probabilityContainer.appendChild(wrapper);
            });
        }
    }
}
"use strict";

// ============================================
// DRISHTIAI - UPLOAD AND PREDICTION
// ============================================

const API_BASE = "http://127.0.0.1:5000";

const STORAGE_KEYS = {
    latest: "drishtiLatestResult",
    history: "drishtiHistory"
};

const imageInput = document.getElementById("imageInput");
const browseButton = document.getElementById("browseButton");
const dropArea = document.getElementById("dropArea");
const previewContainer = document.getElementById("previewContainer");
const previewImage = document.getElementById("previewImage");
const analyzeButton = document.getElementById("analyzeButton");
const loading = document.getElementById("loading");
const resultSection = document.getElementById("resultSection");
const predictedLabel = document.getElementById("predictedLabel");
const confidenceValue = document.getElementById("confidenceValue");
const probabilities = document.getElementById("probabilities");
const removeButton = document.getElementById("removeButton");
const statusMessage = document.getElementById("statusMessage");

let selectedFile = null;
let previewObjectUrl = null;

const CLASS_NAMES = [
    "No DR",
    "Mild",
    "Moderate",
    "Severe",
    "Proliferative DR"
];

// ============================================
// STORAGE HELPERS
// ============================================

function readStorage(key, fallback) {
    try {
        const stored = localStorage.getItem(key);
        return stored === null ? fallback : JSON.parse(stored);
    } catch (error) {
        return fallback;
    }
}

function setStatus(message) {
    if (statusMessage) {
        statusMessage.textContent = message;
    }
}

function setPreviewImage(file) {
    if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
    }

    previewObjectUrl = URL.createObjectURL(file);
    previewImage.src = previewObjectUrl;
}

// ============================================
// IMAGE PREVIEW
// ============================================

function showPreview(file) {
    if (!file || !file.type.startsWith("image/")) {
        alert("Please select a valid image.");
        return;
    }

    const allowedTypes = [
        "image/png",
        "image/jpeg",
        "image/jpg"
    ];

    if (!allowedTypes.includes(file.type)) {
        alert("Please select a PNG or JPEG image.");
        return;
    }

    selectedFile = file;

    setPreviewImage(file);

    previewContainer?.classList.remove("hidden");
    resultSection?.classList.add("hidden");

    if (analyzeButton) {
        analyzeButton.disabled = false;
    }

    setStatus(`Selected image: ${file.name}`);
}

// Browse button: one handler only.
browseButton?.addEventListener("click", function (event) {
    event.stopPropagation();
    imageInput?.click();
});

// Clicking elsewhere in the drop area opens the file picker.
dropArea?.addEventListener("click", function (event) {
    if (
        event.target !== browseButton &&
        !event.target.closest(".sample-card")
    ) {
        imageInput?.click();
    }
});

// File picker.
imageInput?.addEventListener("change", function () {
    const file = imageInput.files?.[0];

    if (file) {
        showPreview(file);
    }
});

// Drag and drop.
dropArea?.addEventListener("dragover", function (event) {
    event.preventDefault();
    dropArea.classList.add("dragging");
});

dropArea?.addEventListener("dragleave", function () {
    dropArea.classList.remove("dragging");
});

dropArea?.addEventListener("drop", function (event) {
    event.preventDefault();
    dropArea.classList.remove("dragging");

    const file = event.dataTransfer?.files?.[0];

    if (file) {
        showPreview(file);

        if (imageInput) {
            imageInput.value = "";
        }
    }
});

// Remove the currently selected image.
removeButton?.addEventListener("click", function () {
    selectedFile = null;

    if (imageInput) {
        imageInput.value = "";
    }

    if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
        previewObjectUrl = null;
    }

    if (previewImage) {
        previewImage.removeAttribute("src");
    }

    previewContainer?.classList.add("hidden");
    resultSection?.classList.add("hidden");

    setStatus("Image removed.");
});

// ============================================
// SAMPLE IMAGE GALLERY
// ============================================

document.querySelectorAll(".sample-card").forEach(function (card) {
    card.addEventListener("click", async function () {
        const category = card.dataset.category;
        const filename = card.dataset.filename;

        if (!category || !filename) {
            return;
        }

        try {
            setStatus("Loading sample image…");

            const url =
                `${API_BASE}/api/samples/` +
                `${encodeURIComponent(category)}/` +
                `${encodeURIComponent(filename)}`;

            const response = await fetch(url);

            if (!response.ok) {
                throw new Error("Could not load the sample image.");
            }

            const blob = await response.blob();

            const file = new File(
                [blob],
                filename,
                { type: blob.type || "image/png" }
            );

            showPreview(file);

            if (imageInput) {
                imageInput.value = "";
            }

            previewContainer?.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });
        } catch (error) {
            setStatus(error.message);
            alert("Sample image error: " + error.message);
        }
    });
});

// ============================================
// SAVE RESULT FOR RESULTS AND HISTORY PAGES
// ============================================

function savePrediction(result, file) {
    const confidence = Number(result.confidence);

    const normalizedProbabilities = {};

    CLASS_NAMES.forEach(function (className) {
        const value = Number(result.probabilities?.[className] ?? 0);

        normalizedProbabilities[className] =
            Number.isFinite(value)
                ? Math.max(0, Math.min(100, value * 100))
                : 0;
    });

    const record = {
        label: String(result.predicted_label || "Unavailable"),
        confidence: Number.isFinite(confidence)
            ? Math.max(0, Math.min(100, confidence * 100))
            : null,
        probabilities: normalizedProbabilities,
        filename: file.name,
        date: new Date().toLocaleString(),
        timestamp: Date.now()
    };

    // Save the latest image as a data URL only when small enough.
    // This avoids filling local storage with large retinal images.
    if (file.size <= 900 * 1024) {
        return fileToDataUrl(file).then(function (imageData) {
            record.imageData = imageData;
            saveRecord(record);
            return record;
        }).catch(function () {
            saveRecord(record);
            return record;
        });
    }

    saveRecord(record);
    return Promise.resolve(record);
}

function fileToDataUrl(file) {
    return new Promise(function (resolve, reject) {
        const reader = new FileReader();

        reader.onload = function () {
            resolve(reader.result);
        };

        reader.onerror = function () {
            reject(new Error("Could not save the preview image."));
        };

        reader.readAsDataURL(file);
    });
}

function saveRecord(record) {
    // Keep the most recent result available to results.html.
    try {
        localStorage.setItem(
            STORAGE_KEYS.latest,
            JSON.stringify(record)
        );
    } catch (error) {
        // If the image data exceeds storage capacity, retry without it.
        const lightweightRecord = { ...record };
        delete lightweightRecord.imageData;

        try {
            localStorage.setItem(
                STORAGE_KEYS.latest,
                JSON.stringify(lightweightRecord)
            );
        } catch (secondError) {
            console.warn("Could not save the latest result.", secondError);
        }
    }

    // Keep a maximum of 50 lightweight history records.
    const history = readStorage(STORAGE_KEYS.history, []);
    const safeHistory = Array.isArray(history) ? history : [];

    safeHistory.unshift({
        label: record.label,
        confidence: record.confidence,
        probabilities: record.probabilities,
        filename: record.filename,
        date: record.date,
        timestamp: record.timestamp
    });

    try {
        localStorage.setItem(
            STORAGE_KEYS.history,
            JSON.stringify(safeHistory.slice(0, 50))
        );
    } catch (error) {
        console.warn("Could not save analysis history.", error);
        setStatus("Prediction completed, but browser history could not be saved.");
    }
}

// ============================================
// RUN MODEL PREDICTION
// ============================================

analyzeButton?.addEventListener("click", async function () {
    if (!selectedFile) {
        alert("Please select an image first.");
        return;
    }

    loading?.classList.remove("hidden");
    resultSection?.classList.add("hidden");

    analyzeButton.disabled = true;
    setStatus("Analyzing image…");

    const formData = new FormData();
    formData.append("image", selectedFile);

    try {
        const response = await fetch(
            `${API_BASE}/api/predict`,
            {
                method: "POST",
                body: formData
            }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.error || "Prediction failed."
            );
        }

        if (!data.result) {
            throw new Error("The API did not return a prediction result.");
        }

        displayResult(data.result);

        await savePrediction(data.result, selectedFile);

        setStatus("Analysis complete. Your result has been saved in this browser.");
    } catch (error) {
        console.error("Prediction error:", error);

        setStatus("Analysis failed.");

        alert(
            "Prediction error: " + error.message
        );
    } finally {
        loading?.classList.add("hidden");
        analyzeButton.disabled = false;
    }
});

// ============================================
// DISPLAY MODEL OUTPUT ON UPLOAD PAGE
// ============================================

function displayResult(result) {
    predictedLabel.textContent =
        result.predicted_label || "Unavailable";

    const confidence = Number(result.confidence);

    confidenceValue.textContent =
        Number.isFinite(confidence)
            ? (confidence * 100).toFixed(2) + "%"
            : "Unavailable";

    probabilities.replaceChildren();

    CLASS_NAMES.forEach(function (className) {
        const probability = Number(
            result.probabilities?.[className] ?? 0
        );

        const percentage = Number.isFinite(probability)
            ? Math.max(0, Math.min(100, probability * 100))
            : 0;

        const row = document.createElement("div");
        row.className = "probability-row";

        const header = document.createElement("div");
        header.className = "probability-header";

        const name = document.createElement("span");
        name.textContent = className;

        const score = document.createElement("span");
        score.textContent = percentage.toFixed(2) + "%";

        const bar = document.createElement("div");
        bar.className = "probability-bar";

        const fill = document.createElement("div");
        fill.className = "probability-fill";
        fill.style.width = percentage + "%";

        header.append(name, score);
        bar.appendChild(fill);
        row.append(header, bar);

        probabilities.appendChild(row);
    });

    resultSection?.classList.remove("hidden");

    resultSection?.scrollIntoView({
        behavior: "smooth",
        block: "nearest"
    });
}
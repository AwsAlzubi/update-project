/**
 * analyze.js
 * Bridges the Analysis UI with the Flask Backend
 */

// 1. Element Selectors
const textInput   = document.getElementById("textInput");
const charCount   = document.getElementById("charCount");
const charCounter = document.querySelector(".char-counter");
const analyzeBtn  = document.getElementById("analyzeBtn");
const spinner     = document.getElementById("spinner");
const btnText     = document.getElementById("btnText");
const resultsCard = document.getElementById("resultsCard");

// 2. Initial Security Check
// Immediately kick unauthorized users back to login
function checkAuth() {
    const token = localStorage.getItem("token");
    if (!token) {
        window.location.href = "/login";
    }
}
checkAuth();

// 3. Real-time Character Counter
// Provides instant feedback as the user types
textInput.addEventListener("input", () => {
    const len = textInput.value.length;
    charCount.textContent = len;
    
    // Add a visual 'warn' class if text is getting too long (CSS handles the red color)
    charCounter.classList.toggle("warn", len > 4500);
});

// 4. Handle Form Submission
document.getElementById("analysisForm").addEventListener("submit", async (e) => {
    e.preventDefault(); // Prevent page reload
    
    const text = textInput.value.trim();
    if (!text) return; // Don't send empty requests

    // UI State: Loading
    analyzeBtn.disabled = true;
    spinner.style.display = "inline-block"; // Show the spinner
    btnText.textContent = "Analyzing...";
    resultsCard.style.display = "none"; // Hide old results

    try {
        const token = localStorage.getItem("token");
        
        // POST request to your Flask API
        const res = await fetch("/api/analyze", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}` // Critical for @require_auth
            },
            body: JSON.stringify({ text })
        });

        const data = await res.json();

        // Handle errors from Flask (e.g., Token expired or invalid input)
        if (!res.ok) {
            if (res.status === 401) window.location.href = "/login";
            throw new Error(data.error || "Analysis failed.");
        }

        // Success: Update the UI with the AI's answer
        showResults(data, text);

    } catch (err) {
        alert("Error: " + err.message);
    } finally {
        // UI State: Reset Button
        analyzeBtn.disabled = false;
        spinner.style.display = "none";
        btnText.textContent = "Analyze";
    }
});

// 5. Update UI with Results
function showResults(data, text) {
    // Note: 'sentiment' and 'confidence_score' keys must match app.py
    const sentiment  = data.sentiment || "neutral";
    const confidence = data.confidence_score ?? 0.0;
 
    // Sentiment Badge Update
    const badge = document.getElementById("sentimentBadge");
    badge.textContent = sentiment.charAt(0).toUpperCase() + sentiment.slice(1);
    
    // Dynamically change badge color based on sentiment (matches CSS classes)
    badge.className = "sentiment-badge badge-" + sentiment;

    // Calculate Word Count on the fly
    document.getElementById("wordCount").textContent =
        text.trim().split(/\s+/).filter(Boolean).length;

    // Update Confidence Percentage
    const pct = Math.round(confidence * 100);
    document.getElementById("confidencePct").textContent = pct + "%";
    
    // Progress Bar Animation
    const bar = document.getElementById("confidenceBar");
    bar.style.width = "0%"; // Reset first for animation effect
    bar.className = "progress-fill fill-" + sentiment;
    
    // Small delay to trigger the CSS transition/slide effect
    setTimeout(() => {
        bar.style.width = pct + "%";
    }, 50);

    // Reveal the card and scroll it into view
    resultsCard.style.display = "block";
    resultsCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

// 6. Utility Functions
function shareResult() {
    const badge = document.getElementById("sentimentBadge").textContent;
    const pct   = document.getElementById("confidencePct").textContent;
    const msg   = `Sentiment: ${badge} (${pct} confidence) — analyzed with TextAnalyzer`;
    
    // Simple copy-to-clipboard functionality
    navigator.clipboard.writeText(msg).then(() => {
        alert("Result copied to clipboard!");
    });
}

function resetForm() {
    textInput.value = "";
    charCount.textContent = "0";
    resultsCard.style.display = "none";
    textInput.focus();
}


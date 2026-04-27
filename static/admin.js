/* ── ADMIN DASHBOARD LOGIC ─────────────────────────────────────── */

// 1. Initialize Chart.js globally so we can update it later
let sentimentChart;

function initChart() {
    const ctx = document.getElementById('sentimentChart').getContext('2d');
    sentimentChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Positive', 'Neutral', 'Negative'],
            datasets: [{
                data: [0, 0, 0],
                backgroundColor: ['#28a745', '#ffc107', '#dc3545'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false
        }
    });
}

// 2. Fetch and Load Data
async function loadDashboardData() {
    // Stick to 'token' to match your login.js
    const token = localStorage.getItem('token');

    if (!token) {
        console.error("No token found, redirecting...");
        window.location.href = '/login';
        return;
    }

    try {
        const response = await fetch('/api/admin/analytics', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });

        if (response.status === 401 || response.status === 403) {
            alert("Unauthorized access. Admins only.");
            window.location.href = '/login';
            return;
        }

        const data = await response.json();

        // Update Metric Cards (Match the IDs in your HTML)
        document.getElementById('total-users').innerText = data.total_users || 0;
        document.getElementById('total-analyses').innerText = data.total_analyses || 0;

        // Update Chart Data
        sentimentChart.data.datasets[0].data = [
            data.sentiment_distribution.positive,
            data.sentiment_distribution.neutral,
            data.sentiment_distribution.negative
        ];
        
        // Refresh the chart to show new bars/slices
        sentimentChart.update();

    } catch (error) {
        console.error("Error loading dashboard:", error);
    }
}

// 3. Logout Function
function logout() {
    localStorage.removeItem('token');
    window.location.href = '/login';
}

// 4. Run Initialization
document.addEventListener('DOMContentLoaded', () => {
    initChart();
    loadDashboardData();
});
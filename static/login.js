document.getElementById("loginForm").addEventListener("submit", async function (e) {
  e.preventDefault();

  const errorMsg = document.getElementById("errorMsg");
  errorMsg.textContent = "";

  const payload = {
    identifier: this.identifier.value.trim(),
    password: this.password.value.trim(),
  };

  try {
    const res = await fetch("/api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
      errorMsg.textContent = data.error || "Something went wrong.";
      return;
    }

    localStorage.setItem("token", data.token);
    window.location.href = data.redirect || "/analysis";

  } catch (err) {
    errorMsg.textContent = "Could not reach the server. Please try again.";
  }

  const token = localStorage.getItem("token");

const res = await fetch("/api/profile/1", {
  headers: {
    "Authorization": `Bearer ${token}`
  }
});
});
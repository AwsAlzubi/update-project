document.getElementById("registerForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errorMsg = document.getElementById("errorMsg");
  errorMsg.textContent = "";

  const payload = {
    username: document.querySelector("#username").value.trim(),
    email: document.querySelector("#email").value.trim(),
    password: document.querySelector("#password").value.trim(),
  };

  try {
    const res = await fetch("/api/register", {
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
    console.error(err); 
    errorMsg.textContent = "Could not reach the server. Please try again.";
  }
});
document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const signupContainer = document.getElementById("signup-container");
  const messageDiv = document.getElementById("message");
  const userMenuToggle = document.getElementById("user-menu-toggle");
  const userMenu = document.getElementById("user-menu");
  const loginButton = document.getElementById("login-button");
  const logoutButton = document.getElementById("logout-button");
  const loginDialog = document.getElementById("login-dialog");
  const loginForm = document.getElementById("login-form");
  const loginMessage = document.getElementById("login-message");
  const closeLoginDialog = document.getElementById("close-login-dialog");

  let isAdmin = false;

  function setAdminState(authenticated) {
    isAdmin = authenticated;
    signupContainer.hidden = !authenticated;
    loginButton.classList.toggle("hidden", authenticated);
    logoutButton.classList.toggle("hidden", !authenticated);
    userMenuToggle.setAttribute(
      "aria-label",
      authenticated ? "Open teacher account menu" : "Open account menu"
    );
  }

  function showMessage(element, text, className) {
    element.textContent = text;
    element.className = `message ${className}`;
  }

  function hideMessage(element) {
    element.className = "message hidden";
  }

  function escapeHtml(value) {
    const element = document.createElement("div");
    element.textContent = value;
    return element.innerHTML;
  }

  async function fetchAuthStatus() {
    try {
      const response = await fetch("/auth/status");
      if (!response.ok) {
        throw new Error("Unable to check login status");
      }
      const result = await response.json();
      setAdminState(result.authenticated);
    } catch (error) {
      setAdminState(false);
      console.error("Error checking login status:", error);
    }
  }

  async function fetchActivities() {
    try {
      const response = await fetch("/activities");
      if (!response.ok) {
        throw new Error("Unable to load activities");
      }
      const activities = await response.json();

      activitiesList.innerHTML = "";
      activitySelect.innerHTML =
        '<option value="">-- Select an activity --</option>';

      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";

        const spotsLeft =
          details.max_participants - details.participants.length;
        const escapedName = escapeHtml(name);
        const participantsHTML =
          details.participants.length > 0
            ? `<div class="participants-section">
              <h5>Participants:</h5>
              <ul class="participants-list">
                ${details.participants
                  .map((email) => {
                    const escapedEmail = escapeHtml(email);
                    const deleteButton = isAdmin
                      ? `<button class="delete-btn" data-activity="${escapedName}" data-email="${escapedEmail}" aria-label="Unregister ${escapedEmail}">❌</button>`
                      : "";
                    return `<li><span class="participant-email">${escapedEmail}</span>${deleteButton}</li>`;
                  })
                  .join("")}
              </ul>
            </div>`
            : `<p><em>No participants yet</em></p>`;

        activityCard.innerHTML = `
          <h4>${escapedName}</h4>
          <p>${escapeHtml(details.description)}</p>
          <p><strong>Schedule:</strong> ${escapeHtml(details.schedule)}</p>
          <p><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <div class="participants-container">
            ${participantsHTML}
          </div>
        `;

        activitiesList.appendChild(activityCard);

        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });

      if (isAdmin) {
        document.querySelectorAll(".delete-btn").forEach((button) => {
          button.addEventListener("click", handleUnregister);
        });
      }
    } catch (error) {
      activitiesList.innerHTML =
        "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  async function handleUnregister(event) {
    const button = event.currentTarget;
    const activity = button.getAttribute("data-activity");
    const email = button.getAttribute("data-email");

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/unregister?email=${encodeURIComponent(email)}`,
        {
          method: "DELETE",
        }
      );
      const result = await response.json();

      if (response.ok) {
        showMessage(messageDiv, result.message, "success");
        await fetchActivities();
      } else {
        showMessage(messageDiv, result.detail || "An error occurred", "error");
        if (response.status === 401) {
          setAdminState(false);
          await fetchActivities();
        }
      }

      setTimeout(() => hideMessage(messageDiv), 5000);
    } catch (error) {
      showMessage(
        messageDiv,
        "Failed to unregister. Please try again.",
        "error"
      );
      console.error("Error unregistering:", error);
    }
  }

  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!isAdmin) {
      showMessage(messageDiv, "Teacher login required", "error");
      return;
    }

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
        }
      );
      const result = await response.json();

      if (response.ok) {
        showMessage(messageDiv, result.message, "success");
        signupForm.reset();
        await fetchActivities();
      } else {
        showMessage(messageDiv, result.detail || "An error occurred", "error");
        if (response.status === 401) {
          setAdminState(false);
          await fetchActivities();
        }
      }

      setTimeout(() => hideMessage(messageDiv), 5000);
    } catch (error) {
      showMessage(
        messageDiv,
        "Failed to sign up. Please try again.",
        "error"
      );
      console.error("Error signing up:", error);
    }
  });

  userMenuToggle.addEventListener("click", () => {
    const isHidden = userMenu.classList.toggle("hidden");
    userMenuToggle.setAttribute("aria-expanded", String(!isHidden));
  });

  loginButton.addEventListener("click", () => {
    userMenu.classList.add("hidden");
    userMenuToggle.setAttribute("aria-expanded", "false");
    loginDialog.showModal();
  });

  closeLoginDialog.addEventListener("click", () => {
    loginDialog.close();
  });

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const formData = new FormData(loginForm);

    try {
      const response = await fetch("/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: formData.get("username"),
          password: formData.get("password"),
        }),
      });
      const result = await response.json();

      if (response.ok) {
        setAdminState(true);
        loginForm.reset();
        hideMessage(loginMessage);
        loginDialog.close();
        await fetchActivities();
      } else {
        showMessage(
          loginMessage,
          result.detail || "Login failed",
          "error"
        );
      }
    } catch (error) {
      showMessage(loginMessage, "Login failed. Please try again.", "error");
      console.error("Error logging in:", error);
    }
  });

  logoutButton.addEventListener("click", async () => {
    try {
      const response = await fetch("/logout", { method: "POST" });
      if (!response.ok) {
        throw new Error("Unable to log out");
      }
      setAdminState(false);
      userMenu.classList.add("hidden");
      userMenuToggle.setAttribute("aria-expanded", "false");
      await fetchActivities();
    } catch (error) {
      showMessage(messageDiv, "Logout failed. Please try again.", "error");
      console.error("Error logging out:", error);
    }
  });

  fetchAuthStatus().then(fetchActivities);
});

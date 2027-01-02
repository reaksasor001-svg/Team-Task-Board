
// Backend API URL
const API_URL = "http://123.108.252.178:5000/api/users";

// Get forms
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

// Show / hide password
document.querySelectorAll(".toggle").forEach(function (button) {
  button.addEventListener("click", function () {
    const input = document.getElementById(button.dataset.target);
    const hidden = input.type === "password";

    input.type = hidden ? "text" : "password";
    button.classList.toggle("active", hidden);
  });
});

// Show validation errors
function setError(input, text) {
  document.getElementById(input.id + "Error").textContent = text;
  input.parentElement.classList.toggle("invalid", text !== "");
  return text === "";
}

// Validate email
function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function rememberUser(user) {
  const email = String(user.email || "").trim().toLowerCase();
  if (!email) return;

  let users = [];
  try {
    users = JSON.parse(localStorage.getItem("users") || "[]");
    if (!Array.isArray(users)) users = [];
  } catch (error) {
    users = [];
  }

  const existing = users.find(function (item) {
    return String(item.email || "").trim().toLowerCase() === email;
  });
  if (existing) {
    existing.name = user.name || existing.name || email;
    existing.email = email;
    if (user.id || user._id) existing.id = user.id || user._id;
  } else {
    users.push({
      id: user.id || user._id || "",
      name: user.name || email,
      email: email
    });
  }
  localStorage.setItem("users", JSON.stringify(users));
}

function saveAuthentication(data) {
  const user = data.user;
  rememberUser(user);
  sessionStorage.setItem("token", data.token);
  sessionStorage.setItem("currentUser", user.name);
  sessionStorage.setItem("currentEmail", user.email);
  sessionStorage.setItem("userId", user.id || user._id || "");
  sessionStorage.setItem("userRole", user.role || "");
  ["token", "currentUser", "currentEmail", "userId", "userRole"].forEach(function (key) {
    localStorage.removeItem(key);
  });
}

// Remove errors while typing
document.querySelectorAll(".field input").forEach(function (input) {
  input.addEventListener("input", function () {
    setError(input, "");
  });
});

// ================= REGISTER =================
if (registerForm) {
  const fullName = document.getElementById("fullName");
  const email = document.getElementById("email");
  const password = document.getElementById("password");
  const confirmPassword = document.getElementById("confirmPassword");

  registerForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const nameValue = fullName.value.trim();
    const emailValue = email.value.trim().toLowerCase();

    const nameOk = setError(
      fullName,
      nameValue ? "" : "Please enter your full name."
    );

    const emailOk = setError(
      email,
      isEmail(emailValue) ? "" : "Please enter a valid email."
    );

    const passOk = setError(
      password,
      password.value.length >= 8
        ? ""
        : "Password needs at least 8 characters."
    );

    const confirmOk = setError(
      confirmPassword,
      confirmPassword.value === password.value && confirmPassword.value
        ? ""
        : "Passwords do not match."
    );

    if (!nameOk || !emailOk || !passOk || !confirmOk) return;

    try {
      const response = await fetch(`${API_URL}/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: nameValue,
          email: emailValue,
          password: password.value
        })
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Registration failed.");
        return;
      }

      rememberUser({ name: nameValue, email: emailValue });
      let loginResponse;
      let loginData;
      try {
        loginResponse = await fetch(`${API_URL}/login`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            email: emailValue,
            password: password.value
          })
        });
        loginData = await loginResponse.json();
      } catch (error) {
        alert("Account created, but automatic sign-in failed. Please log in.");
        window.location.href = "Login.html";
        return;
      }

      if (!loginResponse.ok || !loginData.token || !loginData.user) {
        alert("Account created, but automatic sign-in failed. Please log in." +
          (loginData.message ? " " + loginData.message : ""));
        window.location.href = "Login.html";
        return;
      }

      saveAuthentication(loginData);
      window.location.href = "dashboard.html";

    } catch (error) {
      alert("Cannot connect to the backend. Please check your server.");
      console.error(error);
    }
  });
}

// ================= LOGIN =================
if (loginForm) {
  const loginEmail = document.getElementById("loginEmail");
  const loginPassword = document.getElementById("loginPassword");
  const remember = document.getElementById("remember");
  const loginMessage = document.getElementById("loginMessage");

  loginEmail.value = localStorage.getItem("rememberEmail") || "";

  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    loginMessage.textContent = "";
    loginMessage.classList.remove("fail");

    const emailValue = loginEmail.value.trim().toLowerCase();

    const emailOk = setError(
      loginEmail,
      isEmail(emailValue) ? "" : "Please enter a valid email."
    );

    const passOk = setError(
      loginPassword,
      loginPassword.value ? "" : "Please enter your password."
    );

    if (!emailOk || !passOk) return;

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email: emailValue,
          password: loginPassword.value
        })
      });

      const data = await response.json();

      if (!response.ok) {
        loginMessage.classList.add("fail");
        loginMessage.textContent =
          data.message || "Invalid email or password.";
        return;
      }

      // Save authentication information
      saveAuthentication(data);

      if (remember.checked) {
        localStorage.setItem("rememberEmail", emailValue);
      } else {
        localStorage.removeItem("rememberEmail");
      }

      // Check whether the user arrived through an invitation
const invitationToken = new URLSearchParams(
  window.location.search
).get("invitationToken");

if (invitationToken) {
  try {
    const acceptResponse = await fetch(
      "http://123.108.252.178:5000/api/invitations/accept",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + data.token
        },
        body: JSON.stringify({
          token: invitationToken
        })
      }
    );

    const acceptData = await acceptResponse.json();

    if (!acceptResponse.ok) {
      loginMessage.classList.add("fail");
      loginMessage.textContent =
        acceptData.message || "Could not accept invitation.";
      return;
    }

    alert("Successfully joined " + acceptData.teamName + "!");
  } catch (error) {
    loginMessage.classList.add("fail");
    loginMessage.textContent =
      "Could not connect to invitation service.";
    return;
  }
}

window.location.href = "dashboard.html";

    } catch (error) {
      loginMessage.classList.add("fail");
      loginMessage.textContent = "Cannot connect to the backend.";
      console.error(error);
    }
  });

  // Forgot password
  const forgotLink = document.getElementById("forgotLink");

  if (forgotLink) {
    forgotLink.addEventListener("click", function (event) {
      event.preventDefault();
      loginMessage.classList.add("fail");
      loginMessage.textContent =
        "Password reset is not available yet.";
    });
  }
}

// Used by Login.html and Register.html
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

function getUsers() {
  return JSON.parse(localStorage.getItem("users")) || [];
}

function setError(input, text) {
  document.getElementById(input.id + "Error").textContent = text;
  input.parentElement.classList.toggle("invalid", text !== "");
  return text === "";
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function setSessionUser(user) {
  sessionStorage.setItem("currentUser", user.name);
  sessionStorage.setItem("currentEmail", user.email);
}

// Show / hide password
document.querySelectorAll(".toggle").forEach(function (button) {
  button.addEventListener("click", function () {
    const input = document.getElementById(button.dataset.target);
    const hidden = input.type === "password";
    input.type = hidden ? "text" : "password";
    button.classList.toggle("active", hidden);
  });
});

// Remove the error while typing
document.querySelectorAll(".field input").forEach(function (input) {
  input.addEventListener("input", function () {
    setError(input, "");
  });
});

// ===== Register.html =====
if (registerForm) {
  const fullName = document.getElementById("fullName");
  const email = document.getElementById("email");
  const password = document.getElementById("password");
  const confirmPassword = document.getElementById("confirmPassword");

  registerForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const nameValue = fullName.value.trim();
    const emailValue = email.value.trim().toLowerCase();
    const users = getUsers();
    const taken = users.some(function (u) { return u.email === emailValue; });

    const nameOk = setError(fullName, nameValue ? "" : "Please enter your full name.");
    const emailOk = setError(email,
      !isEmail(emailValue) ? "Please enter a valid email." :
      taken ? "This email already has an account." : "");
    const passOk = setError(password,
      password.value.length >= 8 ? "" : "Password needs at least 8 characters.");
    const confirmOk = setError(confirmPassword,
      confirmPassword.value && confirmPassword.value === password.value ? "" : "Passwords do not match.");

    if (nameOk && emailOk && passOk && confirmOk) {
      users.push({ name: nameValue, email: emailValue, password: password.value });
      localStorage.setItem("users", JSON.stringify(users));
      setSessionUser({ name: nameValue, email: emailValue });
      window.location.href = "dashboard.html";
    }
  });
}

// ===== Login.html =====
if (loginForm) {
  const loginEmail = document.getElementById("loginEmail");
  const loginPassword = document.getElementById("loginPassword");
  const remember = document.getElementById("remember");
  const loginMessage = document.getElementById("loginMessage");

  loginEmail.value = localStorage.getItem("rememberEmail") || "";

  loginForm.addEventListener("submit", function (event) {
    event.preventDefault();
    loginMessage.textContent = "";

    const emailValue = loginEmail.value.trim().toLowerCase();
    const emailOk = setError(loginEmail, isEmail(emailValue) ? "" : "Please enter a valid email.");
    const passOk = setError(loginPassword, loginPassword.value ? "" : "Please enter your password.");
    if (!emailOk || !passOk) return;

    const user = getUsers().find(function (u) {
      return u.email === emailValue && u.password === loginPassword.value;
    });

    if (!user) {
      loginMessage.classList.add("fail");
      loginMessage.textContent = "Wrong email or password.";
      return;
    }

    if (remember.checked) {
      localStorage.setItem("rememberEmail", emailValue);
    } else {
      localStorage.removeItem("rememberEmail");
    }

    setSessionUser(user);
    window.location.href = "dashboard.html";
  });

  document.getElementById("forgotLink").addEventListener("click", function (event) {
    event.preventDefault();
    loginMessage.classList.add("fail");
    loginMessage.textContent = "Password reset is not available in this demo.";
  });
}

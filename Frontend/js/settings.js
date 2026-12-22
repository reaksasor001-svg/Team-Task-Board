(function () {
  const app = window.TeamTaskBoard;
  const el = app.helpers.el;

  function renderSettingsPage(root) {
    root.appendChild(app.helpers.pageHeader("Settings", "Manage your student profile, account security, and deadline reminder preferences."));

    const currentEmail = (localStorage.getItem("currentEmail") || "").trim().toLowerCase();
    const currentName = app.currentUser() || "User";
    let users = [];
    try {
      users = JSON.parse(localStorage.getItem("users") || "[]");
      if (!Array.isArray(users)) users = [];
    } catch (e) {
      users = [];
    }
    const account = users.find(function (user) { return user.email === currentEmail; }) || {};
    const teams = [];
    try {
      const savedTeams = JSON.parse(localStorage.getItem("teamTaskBoard.teams.v1") || "[]");
      if (Array.isArray(savedTeams)) teams.push.apply(teams, savedTeams);
    } catch (e) {}
    const ownedTeam = teams.find(function (team) { return team.ownerEmail === currentEmail; });
    const profileKey = "teamTaskBoard.profile." + (currentEmail || "guest");
    let profile = {};
    try {
      profile = JSON.parse(localStorage.getItem(profileKey) || "{}");
    } catch (e) {
      profile = {};
    }

    const grid = el("div", "settings-grid");
    const left = el("div", "settings-left");
    const right = el("div", "settings-right");

    const profilePanel = el("section", "settings-panel profile-panel");
    const profileHeader = el("div", "settings-profile-header");
    const identity = el("div", "settings-profile-copy");
    identity.appendChild(el("h2", "", profile.fullName || account.name || currentName));
    identity.appendChild(el("p", "settings-profile-team", ownedTeam ? "Team Leader · " + ownedTeam.name : "Team Member"));
    profileHeader.appendChild(identity);
    profilePanel.appendChild(profileHeader);

    const profileForm = el("form", "settings-profile-form");
    function addField(labelText, name, value, type) {
      const field = el("div", "settings-field");
      const label = el("label", "", labelText);
      label.htmlFor = name;
      const input = el("input");
      input.id = name;
      input.name = name;
      input.type = type || "text";
      input.value = value || "";
      field.appendChild(label);
      field.appendChild(input);
      profileForm.appendChild(field);
      return input;
    }

    const fullName = addField("Full Name", "settingsFullName", profile.fullName || account.name || currentName);
    const email = addField("University Email", "settingsEmail", profile.email || account.email || currentEmail, "email");
    const major = addField("Major & Year", "settingsMajor", profile.major || "Computer Science-Junior");
    const role = addField("Team Role", "settingsRole", profile.role || (ownedTeam ? "Team Leader" : "Team Member"));

    const profileMessage = el("p", "settings-form-message");
    profileMessage.setAttribute("role", "status");
    profileForm.appendChild(profileMessage);
    const profileActions = el("div", "settings-form-actions");
    const saveProfile = el("button", "primary settings-save-button", "Save Profile");
    saveProfile.type = "submit";
    profileActions.appendChild(saveProfile);
    profileForm.appendChild(profileActions);

    profileForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const nextName = fullName.value.trim();
      const nextEmail = email.value.trim().toLowerCase();
      if (!nextName) {
        profileMessage.textContent = "Enter a full name.";
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        profileMessage.textContent = "Enter a valid university email.";
        return;
      }
      const duplicate = users.some(function (user) {
        return user.email === nextEmail && user.email !== currentEmail;
      });
      if (duplicate) {
        profileMessage.textContent = "This email is already used by another account.";
        return;
      }

      localStorage.setItem(profileKey, JSON.stringify({
        fullName: nextName,
        email: nextEmail,
        major: major.value.trim(),
        role: role.value.trim()
      }));
      const user = users.find(function (item) { return item.email === currentEmail; });
      if (user) {
        user.name = nextName;
        user.email = nextEmail;
        localStorage.setItem("users", JSON.stringify(users));
      }
      localStorage.setItem("currentUser", nextName);
      localStorage.setItem("currentEmail", nextEmail);
      identity.querySelector("h2").textContent = nextName;
      profileMessage.textContent = "Profile saved.";
    });

    profilePanel.appendChild(profileForm);
    left.appendChild(profilePanel);

    const securityPanel = el("section", "settings-panel security-panel");
    securityPanel.appendChild(el("h2", "settings-panel-title", "Account & Security"));
    securityPanel.appendChild(el("p", "settings-panel-description", "Update your password to keep your team workspace secure."));

    const securityForm = el("form", "settings-security-form");
    const currentPassword = el("input");
    currentPassword.type = "password";
    currentPassword.placeholder = "********";
    currentPassword.id = "settingsCurrentPassword";
    const currentField = el("div", "settings-field");
    const currentLabel = el("label", "", "Current Password");
    currentLabel.htmlFor = currentPassword.id;
    currentField.appendChild(currentLabel);
    currentField.appendChild(currentPassword);
    securityForm.appendChild(currentField);

    const passwordRow = el("div", "settings-password-row");
    function passwordField(labelText, id, placeholder) {
      const field = el("div", "settings-field");
      const label = el("label", "", labelText);
      label.htmlFor = id;
      const input = el("input");
      input.id = id;
      input.type = "password";
      input.placeholder = placeholder;
      field.appendChild(label);
      field.appendChild(input);
      passwordRow.appendChild(field);
      return input;
    }
    const newPassword = passwordField("New Password", "settingsNewPassword", "At least 8 Characters");
    const confirmPassword = passwordField("Confirm New Password", "settingsConfirmPassword", "Re-enter new password");
    securityForm.appendChild(passwordRow);

    const securityMessage = el("p", "settings-form-message");
    securityMessage.setAttribute("role", "status");
    securityForm.appendChild(securityMessage);
    const securityActions = el("div", "settings-form-actions");
    const updatePassword = el("button", "primary settings-save-button", "Update Password");
    updatePassword.type = "submit";
    securityActions.appendChild(updatePassword);
    securityForm.appendChild(securityActions);

    securityForm.addEventListener("submit", function (event) {
      event.preventDefault();
      const user = users.find(function (item) { return item.email === currentEmail; });
      if (!user) {
        securityMessage.textContent = "No local account was found.";
        return;
      }
      if (currentPassword.value !== user.password) {
        securityMessage.textContent = "Current password is incorrect.";
        return;
      }
      if (newPassword.value.length < 8) {
        securityMessage.textContent = "New password needs at least 8 characters.";
        return;
      }
      if (newPassword.value !== confirmPassword.value) {
        securityMessage.textContent = "Passwords do not match.";
        return;
      }
      user.password = newPassword.value;
      localStorage.setItem("users", JSON.stringify(users));
      currentPassword.value = "";
      newPassword.value = "";
      confirmPassword.value = "";
      securityMessage.textContent = "Password updated.";
    });

    securityPanel.appendChild(securityForm);
    left.appendChild(securityPanel);

    const notificationPanel = el("section", "settings-panel notification-panel");
    notificationPanel.appendChild(el("h2", "settings-panel-title", "Notification Settings"));
    notificationPanel.appendChild(el("p", "settings-panel-description", "Control deadline reminders and team update alerts."));

    function settingToggle(title, description, key, checked, onChange) {
      const card = el("div", "settings-notification-card");
      const copy = el("div", "settings-notification-copy");
      copy.appendChild(el("h3", "", title));
      copy.appendChild(el("p", "", description));
      card.appendChild(copy);
      const label = el("label", "settings-switch");
      const input = el("input");
      input.type = "checkbox";
      input.checked = checked;
      if (key) input.id = key;
      const track = el("span", "settings-switch-track");
      track.appendChild(el("span", "settings-switch-thumb"));
      label.appendChild(input);
      label.appendChild(track);
      input.addEventListener("change", function () {
        if (key) localStorage.setItem(key, String(input.checked));
        if (onChange) onChange(input.checked);
      });
      card.appendChild(label);
      notificationPanel.appendChild(card);
    }

    settingToggle(
      "Enable Deadline Reminders",
      "Notify me when a deadline is within 24 hours.",
      "",
      app.remindersEnabled(),
      function (enabled) { app.setRemindersEnabled(enabled); }
    );
    settingToggle(
      "Overdue Task Alerts",
      "Highlight missed deadlines in daily morning digests.",
      "teamTaskBoard.notifications.overdue",
      localStorage.getItem("teamTaskBoard.notifications.overdue") !== "false"
    );
    settingToggle(
      "Task Comments & Updates",
      "Alert me when teammates post a comment or update a task.",
      "teamTaskBoard.notifications.comments",
      localStorage.getItem("teamTaskBoard.notifications.comments") !== "false"
    );

    const summaryCard = el("div", "settings-notification-card summary-card");
    const summaryCopy = el("div", "settings-notification-copy");
    summaryCopy.appendChild(el("h3", "", "Weekly Progress Summary"));
    summaryCopy.appendChild(el("p", "", "Receive a Sunday email with team completion stats."));
    summaryCard.appendChild(summaryCopy);
    const summaryToggle = el("label", "settings-switch");
    const summaryInput = el("input");
    summaryInput.type = "checkbox";
    summaryInput.checked = localStorage.getItem("teamTaskBoard.notifications.summary") === "true";
    const summaryTrack = el("span", "settings-switch-track");
    summaryTrack.appendChild(el("span", "settings-switch-thumb"));
    summaryToggle.appendChild(summaryInput);
    summaryToggle.appendChild(summaryTrack);
    summaryInput.addEventListener("change", function () {
      localStorage.setItem("teamTaskBoard.notifications.summary", String(summaryInput.checked));
    });
    summaryCard.appendChild(summaryToggle);
    notificationPanel.appendChild(summaryCard);
    right.appendChild(notificationPanel);

    grid.appendChild(left);
    grid.appendChild(right);
    root.appendChild(grid);
  }

  app.registerPage("settings", renderSettingsPage);
  function initializeSettingsPage() { app.startPage("settings"); }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeSettingsPage, { once: true });
  } else {
    initializeSettingsPage();
  }
})();

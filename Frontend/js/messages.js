(function () {
  const app = window.TeamTaskBoard;
  const el = app.helpers.el;
  const teamMessagesKey = "teamTaskBoard.messages.v1";
  let activeTeamChatId = "";
  let activeTab = "chat";
  let refreshActiveChat = null;
  let storageListenerAdded = false;
  let profileDismissalListenerAdded = false;

  function normalizeEmail(value) {
    return String(value || "").trim().toLowerCase();
  }

  function initialsFor(name) {
    return String(name || "").split(/\s+/).filter(Boolean).slice(0, 2)
      .map(function (part) { return part.charAt(0).toUpperCase(); }).join("") || "?";
  }

  function profilePicture(email) {
    const normalizedEmail = normalizeEmail(email);
    return normalizedEmail ? localStorage.getItem("avatar:" + normalizedEmail) || "" : "";
  }

  function createProfileImage(name, email, className) {
    const picture = profilePicture(email);
    if (picture) {
      const image = el("img", className);
      image.src = picture;
      image.alt = name + " profile picture";
      return image;
    }
    return el("span", className + " profile-initials", initialsFor(name));
  }

  function showProfileCard(list, row, name, email) {
    const existingCards = list.querySelectorAll(".message-profile-card");
    const alreadyOpen = existingCards.length && existingCards[0].parentElement === row;
    existingCards.forEach(function (card) { card.remove(); });
    if (alreadyOpen) return;

    const card = el("div", "message-profile-card");
    card.setAttribute("role", "dialog");
    card.appendChild(createProfileImage(name, email, "message-profile-card-picture"));
    card.appendChild(el("strong", "", name));
    card.appendChild(el("span", "", normalizeEmail(email) || "Email unavailable"));
    row.appendChild(card);

    if (!profileDismissalListenerAdded) {
      document.addEventListener("click", function (event) {
        if (event.target.closest(".message-profile-card, .team-message-avatar")) return;
        document.querySelectorAll(".message-profile-card").forEach(function (profileCard) {
          profileCard.remove();
        });
      });
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
          document.querySelectorAll(".message-profile-card").forEach(function (profileCard) {
            profileCard.remove();
          });
        }
      });
      profileDismissalListenerAdded = true;
    }
  }

  function readMessages() {
    const messages = JSON.parse(localStorage.getItem(teamMessagesKey) || "[]");
    if (!Array.isArray(messages)) throw new TypeError("Expected a list of team messages in local storage.");
    return messages;
  }

  function setTeamInUrl(teamId) {
    const url = new URL(window.location.href);
    if (teamId) url.searchParams.set("team", teamId);
    else url.searchParams.delete("team");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
  }

  function addTab(parent, label, tabName, root) {
    const button = el("button", "messages-tab" + (activeTab === tabName ? " active" : ""), label);
    button.type = "button";
    button.setAttribute("role", "tab");
    button.setAttribute("aria-selected", String(activeTab === tabName));
    button.addEventListener("click", function () {
      activeTab = tabName;
      renderMessagesPage(root);
    });
    parent.appendChild(button);
  }

  function renderMessagesPage(root) {
    const teams = app.getTeams();
    const params = new URLSearchParams(window.location.search);
    const requestedTeamId = params.get("team");
    const requestedTeam = requestedTeamId && teams.find(function (team) {
      return String(team.id) === requestedTeamId;
    });

    if (requestedTeamId) {
      activeTeamChatId = requestedTeam ? String(requestedTeam.id) : "";
    } else if (!teams.some(function (team) { return String(team.id) === activeTeamChatId; })) {
      activeTeamChatId = teams.length ? String(teams[0].id) : "";
    }

    const activeTeam = teams.find(function (team) { return String(team.id) === activeTeamChatId; });
    root.textContent = "";
    root.appendChild(app.helpers.pageHeader(activeTeam ? activeTeam.name : "Messages", "Team group chat and activity."));

    const controls = el("div", "messages-controls");
    const teamLabel = el("label", "messages-team-label", "Team");
    const teamSelect = el("select", "messages-team-select");
    teamSelect.setAttribute("aria-label", "Choose a team chat");
    const teamPlaceholder = el("option", "", teams.length ? "Choose a team" : "No teams available");
    teamPlaceholder.value = "";
    teamSelect.appendChild(teamPlaceholder);
    teams.forEach(function (team) {
      const option = el("option", "", team.name);
      option.value = String(team.id);
      teamSelect.appendChild(option);
    });
    teamSelect.value = activeTeamChatId;
    teamSelect.disabled = teams.length === 0;
    teamSelect.addEventListener("change", function () {
      activeTeamChatId = teamSelect.value;
      setTeamInUrl(activeTeamChatId);
      renderMessagesPage(root);
    });
    teamLabel.appendChild(teamSelect);
    controls.appendChild(teamLabel);

    const tabs = el("div", "messages-tabs");
    tabs.setAttribute("role", "tablist");
    addTab(tabs, "Group Chat", "chat", root);
    addTab(tabs, "Activity", "activity", root);
    controls.appendChild(tabs);
    root.appendChild(controls);

    const panel = app.helpers.pagePanel("", "messages-panel");
    if (activeTab === "activity") {
      panel.appendChild(el("h2", "messages-section-title", "Team Activity"));
      const list = el("div", "message-list activity-list");
      const activity = app.getActivity();
      if (!activity.length) {
        list.appendChild(el("p", "muted", "No activity or deadline reminders yet."));
      }
      activity.forEach(function (item) {
        const message = el("article", "message-item activity-item");
        message.appendChild(el("p", "", String(item.text || "")));
        message.appendChild(el("small", "", app.helpers.timeAgo(item.time)));
        list.appendChild(message);
      });
      panel.appendChild(list);
      root.appendChild(panel);
      return;
    }

    const heading = el("div", "team-chat-heading");
    heading.appendChild(el("h2", "", activeTeam ? activeTeam.name : "Choose a team"));
    const teamLink = el("a", "team-chat-back", "Team Members");
    teamLink.href = "teammembers.html";
    heading.appendChild(teamLink);
    panel.appendChild(heading);

    if (!activeTeam) {
      panel.appendChild(el("p", "muted messages-empty", teams.length
        ? "Choose one of your teams to view its group chat."
        : "Join or create a team to start a group chat."));
      root.appendChild(panel);
      refreshActiveChat = null;
      return;
    }

    const list = el("div", "message-list");
    panel.appendChild(list);

    function drawMessages() {
      list.textContent = "";
      const messages = readMessages().filter(function (message) {
        return String(message.teamId || "") === activeTeamChatId;
      });
      if (!messages.length) {
        list.appendChild(el("p", "muted messages-empty", "No messages yet. Start the conversation with your team."));
        list.scrollTop = list.scrollHeight;
        return;
      }

      messages.forEach(function (item) {
        const sender = String(item.sender || "Team member");
        const senderEmail = normalizeEmail(item.senderEmail);
        const isMine = senderEmail === normalizeEmail(app.currentEmail());
        const row = el("article", "team-message" + (isMine ? " own" : ""));
        const avatar = el("button", "team-message-avatar");
        avatar.type = "button";
        avatar.setAttribute("aria-label", "View " + sender + "'s profile");
        avatar.appendChild(createProfileImage(sender, senderEmail, "team-message-avatar-image"));
        avatar.addEventListener("click", function (event) {
          event.stopPropagation();
          showProfileCard(list, row, sender, senderEmail);
        });
        row.appendChild(avatar);
        const bubble = el("div", "team-message-bubble");
        const meta = el("div", "team-message-meta");
        meta.appendChild(el("strong", "team-message-author", sender));
        const timestamp = Number(item.time);
        meta.appendChild(el("time", "team-message-time", Number.isFinite(timestamp)
          ? new Date(timestamp).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
          : ""));
        bubble.appendChild(meta);
        bubble.appendChild(el("p", "team-message-text", String(item.text || "")));
        row.appendChild(bubble);
        list.appendChild(row);
      });
      list.scrollTop = list.scrollHeight;
    }

    const form = el("form", "message-form");
    const input = el("input");
    input.type = "text";
    input.maxLength = 500;
    input.placeholder = "Write a message to your team...";
    input.setAttribute("aria-label", "Write a message to your team");
    input.required = true;
    const send = el("button", "primary", "Send");
    send.type = "submit";
    form.appendChild(input);
    form.appendChild(send);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) {
        input.focus();
        return;
      }
      const messages = readMessages();
      messages.push({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        teamId: activeTeamChatId,
        sender: app.currentUser() || "Team member",
        senderEmail: normalizeEmail(app.currentEmail()),
        text: text,
        time: Date.now()
      });
      localStorage.setItem(teamMessagesKey, JSON.stringify(messages));
      input.value = "";
      drawMessages();
      input.focus();
    });
    panel.appendChild(form);
    root.appendChild(panel);
    drawMessages();
    refreshActiveChat = drawMessages;

    if (!storageListenerAdded) {
      window.addEventListener("storage", function (event) {
        if (event.key === teamMessagesKey && activeTeamChatId && activeTab === "chat" && refreshActiveChat) {
          refreshActiveChat();
        } else if (event.key && event.key.indexOf("avatar:") === 0 &&
          activeTab === "chat" && refreshActiveChat) {
          refreshActiveChat();
        }
      });
      window.addEventListener("team-task-board:avatar-change", function () {
        if (activeTab === "chat" && refreshActiveChat) refreshActiveChat();
      });
      window.addEventListener("team-task-board:profile-change", function () {
        if (activeTab === "chat" && refreshActiveChat) refreshActiveChat();
      });
      storageListenerAdded = true;
    }
  }

  function renderProjectTeamChat(root, teamId) {
    activeTab = "chat";
    const url = new URL(window.location.href);
    url.searchParams.set("team", String(teamId));
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
    renderMessagesPage(root);

    const pageHeader = root.querySelector(".page-topbar");
    const controls = root.querySelector(".messages-controls");
    const heading = root.querySelector(".team-chat-heading");
    if (pageHeader) pageHeader.remove();
    if (controls) controls.remove();
    if (heading) heading.remove();
  }

  app.renderTeamChat = renderProjectTeamChat;
  app.registerPage("messages", renderMessagesPage);
  function initializeMessagesPage() { app.startPage("messages"); }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeMessagesPage, { once: true });
  } else {
    initializeMessagesPage();
  }
})();

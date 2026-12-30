(function () {
  const app = window.TeamTaskBoard;
  const el = app.helpers.el;
  const teamMessagesKey = "teamTaskBoard.messages.v1";
  let activeTeamChatId = "";
  let storageListenerAdded = false;

  function renderMessagesPage(root) {
    const teamId = new URLSearchParams(window.location.search).get("team");
    if (teamId) {
      renderTeamChat(root, teamId);
      return;
    }
    activeTeamChatId = "";

    root.appendChild(app.helpers.pageHeader("Messages", "Team updates and automatic deadline reminders."));
    const panel = app.helpers.pagePanel("Team Activity", "messages-panel");
    const list = el("div", "message-list");
    const activity = app.getActivity();
    if (!activity.length) list.appendChild(el("p", "muted", "No messages yet. Updates and deadline reminders will appear here."));
    activity.forEach(function (item) {
      const message = el("article", "message-item");
      message.appendChild(el("p", "", item.text));
      message.appendChild(el("small", "", app.helpers.timeAgo(item.time)));
      list.appendChild(message);
    });
    panel.appendChild(list);
    const form = el("form", "message-form");
    const input = el("input");
    input.type = "text";
    input.maxLength = 500;
    input.placeholder = "Write a team update...";
    input.setAttribute("aria-label", "Write a team update");
    input.required = true;
    const send = el("button", "primary", "Send");
    send.type = "submit";
    form.appendChild(input);
    form.appendChild(send);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      const text = input.value.trim();
      if (!text) return;
      app.addActivity((app.currentUser() || "User") + ": " + text);
      app.save();
      app.refreshPage();
    });
    panel.appendChild(form);
    root.appendChild(panel);
  }

  function renderTeamChat(root, teamId) {
    const teams = JSON.parse(localStorage.getItem("teamTaskBoard.teams.v1") || "[]");
    if (!Array.isArray(teams)) throw new TypeError("Expected a list of teams in local storage.");
    const email = (sessionStorage.getItem("currentEmail") || "").trim().toLowerCase();
    const team = teams.find(function (item) { return item.id === teamId; });

    root.appendChild(app.helpers.pageHeader("Group Chat", team ? team.name : "Team messages"));
    const panel = app.helpers.pagePanel("", "messages-panel");
    if (!team || !Array.isArray(team.memberEmails) || team.memberEmails.indexOf(email) === -1) {
      panel.appendChild(el("p", "muted", "This team chat is unavailable. Join the team before opening its chat."));
      const back = el("a", "member-view-tasks", "Back to Team Members");
      back.href = "teammembers.html";
      panel.appendChild(back);
      root.appendChild(panel);
      return;
    }

    activeTeamChatId = teamId;
    const heading = el("div", "team-chat-heading");
    heading.appendChild(el("h2", "", team.name));
    const teamLink = el("a", "team-chat-back", "Team Members");
    teamLink.href = "teammembers.html";
    heading.appendChild(teamLink);
    panel.appendChild(heading);

    const list = el("div", "message-list");
    panel.appendChild(list);

    function drawMessages() {
      list.textContent = "";
      const allMessages = JSON.parse(localStorage.getItem(teamMessagesKey) || "[]");
      if (!Array.isArray(allMessages)) throw new TypeError("Expected a list of team messages in local storage.");
      const messages = allMessages.filter(function (message) { return message.teamId === teamId; });
      if (!messages.length) {
        list.appendChild(el("p", "muted", "No messages yet. Start the conversation with your team."));
        return;
      }
      messages.forEach(function (item) {
        const message = el("article", "message-item");
        message.appendChild(el("strong", "team-message-author", item.sender || "Team member"));
        message.appendChild(el("p", "", item.text));
        message.appendChild(el("small", "", app.helpers.timeAgo(item.time)));
        list.appendChild(message);
      });
      list.scrollTop = list.scrollHeight;
    }

    drawMessages();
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
      if (!text) return;
      const messages = JSON.parse(localStorage.getItem(teamMessagesKey) || "[]");
      if (!Array.isArray(messages)) throw new TypeError("Expected a list of team messages in local storage.");
      messages.push({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        teamId: teamId,
        sender: app.currentUser() || "Team member",
        senderEmail: email,
        text: text,
        time: Date.now()
      });
      localStorage.setItem(teamMessagesKey, JSON.stringify(messages));
      app.refreshPage();
    });
    panel.appendChild(form);
    root.appendChild(panel);

    if (!storageListenerAdded) {
      window.addEventListener("storage", function (event) {
        if (event.key === teamMessagesKey && activeTeamChatId) app.refreshPage();
      });
      storageListenerAdded = true;
    }
  }

  app.registerPage("messages", renderMessagesPage);
  function initializeMessagesPage() { app.startPage("messages"); }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeMessagesPage, { once: true });
  } else {
    initializeMessagesPage();
  }
})();

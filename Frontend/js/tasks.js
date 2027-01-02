(function () {
  const app = window.TeamTaskBoard;
  const el = app.helpers.el;

  function renderProjectSettings(root, team) {
    const details = app.getTeamDetails(team.id) || team;
    const panel = el("section", "panel project-settings-panel");
    panel.appendChild(el("h2", "", "Project settings"));

    [
      ["Project name", details.name || team.name],
      ["Description", details.description || "No description provided."],
      ["Invite code", details.code || "Invite code unavailable."]
    ].forEach(function (item) {
      const row = el("div", "project-setting-row");
      row.appendChild(el("span", "", item[0]));
      row.appendChild(el("strong", "", item[1]));
      panel.appendChild(row);
    });

    const isOwner = app.isProjectOwner(team.id);
    const action = el("button", "project-danger-button" + (isOwner ? " delete-project-button" : ""), isOwner ? "Delete Project" : "Leave Project");
    action.type = "button";
    action.disabled = !isOwner;
    panel.appendChild(action);

    if (isOwner) {
      const status = el("p", "project-delete-status");
      status.setAttribute("role", "status");
      panel.appendChild(status);

      const dialog = el("dialog", "project-delete-dialog");
      const title = el("h2", "", "Delete this project?");
      title.id = "projectDeleteTitle";
      dialog.setAttribute("aria-labelledby", title.id);
      dialog.appendChild(title);

      const actions = el("div", "project-delete-actions");
      const cancelButton = el("button", "project-delete-cancel", "Cancel");
      cancelButton.type = "button";
      cancelButton.addEventListener("click", function () { dialog.close(); });
      const confirmButton = el("button", "project-delete-confirm", "Delete");
      confirmButton.type = "button";
      confirmButton.addEventListener("click", async function () {
        confirmButton.disabled = true;
        status.textContent = "Deleting...";

        try {
          const response = await fetch(
            "http://123.108.252.178:5000/api/teams/" + encodeURIComponent(team.id),
            {
              method: "DELETE",
              headers: {
                Authorization: "Bearer " + app.currentToken()
              }
            }
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(data.message || "Could not delete project");
          }

          const teams = JSON.parse(
            localStorage.getItem("teamTaskBoard.teams.v1") || "[]"
          );

          localStorage.setItem(
            "teamTaskBoard.teams.v1",
            JSON.stringify(teams.filter(function (item) {
              return String(item.id || item._id) !== String(team.id);
            }))
          );

          window.location.href = "teammembers.html";
        } catch (error) {
          status.textContent = error.message;
          confirmButton.disabled = false;
        }
      });
      actions.appendChild(cancelButton);
      actions.appendChild(confirmButton);
      dialog.appendChild(actions);
      root.appendChild(dialog);

      action.addEventListener("click", function () { dialog.showModal(); });
      dialog.addEventListener("click", function (event) {
        if (event.target === dialog) dialog.close();
      });
    } else {
      panel.appendChild(el("p", "project-action-unavailable",
        "Leaving a project is unavailable: the backend has no member leave endpoint."));
    }
    root.appendChild(panel);
  }

  function renderTasksPage(root) {
    root.textContent = "";
    const params = new URLSearchParams(window.location.search);
    const selectedTeamId = params.get("team");
    const projectScoped = Boolean(selectedTeamId);
    const selectedMember = projectScoped ? null : params.get("member");
    const selectedTeam = selectedTeamId
      ? app.getTeams().find(function (team) { return String(team.id) === String(selectedTeamId); })
      : null;
    const header = app.helpers.pageHeader(
      selectedTeam ? selectedTeam.name : (projectScoped ? "Project not found" : "My Tasks"),
      selectedTeam ? "Project workspace." : (projectScoped ? "This project is unavailable." : "See task ownership, deadlines, and progress at a glance."),
      projectScoped && selectedTeam ? selectedTeam.id : ""
    );
    if (projectScoped && !selectedTeam) {
      const actions = header.querySelector(".top-actions");
      if (actions) actions.textContent = "";
    }
    root.appendChild(header);

    if (projectScoped) {
      const backLink = el("a", "task-back-link", "Back to Projects");
      backLink.href = "teammembers.html";
      root.appendChild(backLink);
    }
    if (projectScoped && !selectedTeam) {
      const accessMessage = el("section", "task-project-empty");
      accessMessage.appendChild(el("h2", "", "You don't have access"));
      accessMessage.appendChild(el("p", "", "This project is unavailable or you are not a member."));
      root.appendChild(accessMessage);
      return;
    }

    if (projectScoped && selectedTeam) {
      document.title = selectedTeam.name + " - Team Task Board";
      const topActions = header.querySelector(".top-actions");
      if (topActions) {
        if (params.get("tab") === "chat" || params.get("tab") === "members" ||
          params.get("tab") === "settings") {
          topActions.textContent = "";
        } else {
          const addTaskButton = topActions.querySelector(".primary");
          if (addTaskButton) addTaskButton.textContent = "Add Task";
        }
      }

      const tabs = el("nav", "project-tabs");
      tabs.setAttribute("aria-label", "Project sections");
      tabs.setAttribute("role", "tablist");
      const projectTabItems = [
        ["tasks", "Tasks"],
        ["chat", "Group Chat"],
        ["members", "Members"],
        ["settings", "Settings"]
      ];
      const requestedTab = params.get("tab") || "tasks";
      const activeTab = projectTabItems.some(function (item) { return item[0] === requestedTab; })
        ? requestedTab
        : "tasks";
      projectTabItems.forEach(function (item) {
        const button = el("button", "project-tab" + (activeTab === item[0] ? " active" : ""), item[1]);
        button.type = "button";
        button.setAttribute("role", "tab");
        button.setAttribute("aria-selected", String(activeTab === item[0]));
        button.addEventListener("click", function () {
          const url = new URL(window.location.href);
          url.searchParams.set("tab", item[0]);
          window.history.replaceState({}, "", url.pathname + url.search + url.hash);
          renderTasksPage(root);
        });
        tabs.appendChild(button);
      });
      root.appendChild(tabs);

      if (activeTab === "chat") {
        const chat = el("div", "project-tab-content project-tab-chat");
        if (typeof app.renderTeamChat === "function") {
          app.renderTeamChat(chat, selectedTeam.id);
        } else {
          chat.appendChild(el("p", "muted", "Group chat is unavailable."));
        }
        root.appendChild(chat);
        return;
      }
      if (activeTab === "members") {
        const members = el("div", "project-tab-content project-tab-members");
        if (typeof app.renderProjectMembers === "function") {
          app.renderProjectMembers(members, selectedTeam.id);
        } else {
          members.appendChild(el("p", "muted", "Project members are unavailable."));
        }
        root.appendChild(members);
        return;
      }
      if (activeTab === "settings") {
        renderProjectSettings(root, selectedTeam);
        return;
      }
    } else {
      document.title = "My Tasks - Team Task Board";
    }

    const scopeTasks = (projectScoped ? app.getTeamTasks(selectedTeam.id) : app.getTasks()).filter(function (task) {
      return !projectScoped || (selectedTeam && String(task.teamId) === String(selectedTeam.id));
    });
    if (scopeTasks.length === 0 && (!projectScoped || selectedTeam)) {
      const emptyProject = el("section", "task-project-empty");
      emptyProject.appendChild(el("h2", "", "No tasks yet"));
      emptyProject.appendChild(el("p", "", selectedTeam
        ? "Add the first task to " + selectedTeam.name + "."
        : "Create a task to get started."));
      root.appendChild(emptyProject);
      if (projectScoped && selectedTeam) return;
    }

    const filters = el("div", "task-filter-bar");
    const search = el("input");
    search.type = "search";
    search.placeholder = "Search by task title, description, or member...";
    search.setAttribute("aria-label", "Search by task title, description, or member");
    const statusFilter = el("select");
    [["", "All Statuses"], ["todo", "To Do"], ["progress", "In Progress"], ["review", "Review"], ["done", "Done"]].forEach(function (item) {
      const option = el("option", "", item[1]);
      option.value = item[0];
      statusFilter.appendChild(option);
    });
    const priorityFilter = el("select");
    [["all", "All priorities"], ["High", "High"], ["Medium", "Medium"], ["Low", "Low"]].forEach(function (item) {
      const option = el("option", "", item[1]);
      option.value = item[0];
      priorityFilter.appendChild(option);
    });
    const memberFilter = el("select");
    memberFilter.setAttribute("aria-label", "Filter by member");
    const allMembers = el("option", "", "All Members");
    allMembers.value = "";
    memberFilter.appendChild(allMembers);
    const projectMemberNames = projectScoped
      ? Array.from(new Set(scopeTasks.map(function (task) { return task.assignee; }).filter(Boolean)))
      : app.getMembers();
    projectMemberNames.forEach(function (member) {
      const option = el("option", "", member);
      option.value = member;
      memberFilter.appendChild(option);
    });
    if (selectedMember && projectMemberNames.indexOf(selectedMember) === -1) {
      const option = el("option", "", selectedMember);
      option.value = selectedMember;
      memberFilter.appendChild(option);
    }
    memberFilter.value = selectedMember || "";
    filters.appendChild(search);
    filters.appendChild(statusFilter);
    filters.appendChild(priorityFilter);
    filters.appendChild(memberFilter);
    root.appendChild(filters);

    const board = el("div", "task-board");
    root.appendChild(board);
    const statuses = [
      { value: "todo", label: "To Do", description: "Ready to get started" },
      { value: "progress", label: "In Progress", description: "Currently being worked on" },
      { value: "review", label: "Review", description: "Ready for review" },
      { value: "done", label: "Done", description: "Finished tasks" }
    ];

    function drawBoard() {
      board.textContent = "";
      const query = search.value.trim().toLowerCase();
      const availableTasks = projectScoped ? app.getTeamTasks(selectedTeam.id) : app.getTasks();
      const filtered = availableTasks.filter(function (task) {
        const searchableText = [task.title, task.description, task.assignee].join(" ").toLowerCase();
        const taskEmail = String(task.assigneeEmail || task.assigneeId || "").trim().toLowerCase();
        const matchesSelectedMember = !memberFilter.value ||
          task.assignee === memberFilter.value ||
          taskEmail === memberFilter.value.trim().toLowerCase();
        const matchesProject = !projectScoped ||
          Boolean(selectedTeam && String(task.teamId) === String(selectedTeam.id));
        return (!query || searchableText.indexOf(query) !== -1) &&
          matchesProject &&
          (!statusFilter.value || task.status === statusFilter.value) &&
          (priorityFilter.value === "all" || task.priority === priorityFilter.value) &&
          matchesSelectedMember;
      });

      statuses.forEach(function (item) {
        const tasks = filtered.filter(function (task) { return task.status === item.value; });
        const column = el("section", "task-column status-" + item.value);
        const heading = el("div", "task-column-heading");
        const title = el("div", "task-column-title");
        title.appendChild(el("span", "task-status-dot"));
        title.appendChild(el("h3", "", item.label));
        heading.appendChild(title);
        heading.appendChild(el("span", "task-count", String(tasks.length)));
        column.appendChild(heading);
        column.appendChild(el("p", "task-column-description", item.description));

        const cards = el("div", "task-card-list");
        if (!tasks.length) {
          cards.appendChild(el("p", "task-board-empty", filtered.length ? "No tasks here yet." : "No tasks match these filters."));
        }

        tasks.forEach(function (task) {
          const card = el("article", "task-card");
          card.appendChild(el("h4", "task-card-title", task.title));
          card.appendChild(el("p", "task-card-project", app.getTeamName(task.teamId)));

          const assignee = el("p", "task-card-assignee");
          assignee.appendChild(el("span", "task-card-label", "Assigned to"));
          const assigneeEmail = task.assigneeEmail ||
            (String(task.assigneeId || "").indexOf("@") !== -1 ? task.assigneeId : "");
          const assigneeName = task.assignee || "Unassigned";
          assignee.appendChild(el("span", "", assigneeEmail
            ? assigneeName + " (" + assigneeEmail + ")"
            : assigneeName));
          card.appendChild(assignee);

          const details = el("div", "task-card-details");
          const due = el("span", "task-card-due");
          due.appendChild(el("span", "task-card-label", "Due"));
          due.appendChild(el("span", "", task.due
            ? app.helpers.fmtDate(app.helpers.parseDate(task.due)) + " · " + app.helpers.fmtTime(app.helpers.dueTime(task))
            : "No due date"));
          details.appendChild(due);
          details.appendChild(el("span", "task-priority priority-" + String(task.priority || "Medium").toLowerCase(), task.priority || "Medium"));
          card.appendChild(details);

          const actions = el("div", "task-card-actions");
          const status = el("select", "row-status");
          status.setAttribute("aria-label", "Change status for " + task.title);
          statuses.forEach(function (statusOption) {
            const option = el("option", "", statusOption.label);
            option.value = statusOption.value;
            option.selected = task.status === statusOption.value;
            status.appendChild(option);
          });
          status.disabled = !app.canUpdateTaskStatus(task);
          status.addEventListener("change", function () {
            if (!app.canUpdateTaskStatus(task)) return;
            task.status = status.value;
            task.updatedByEmail = app.currentEmail();
            task.updatedAt = Date.now();
            app.addActivity(app.currentUser() + " updated " + task.title + " to " + status.options[status.selectedIndex].text, task.teamId);
            app.save();
            app.refreshPage();
          });
          actions.appendChild(status);

          const remove = el("button", "task-delete", "Delete");
          remove.type = "button";
          remove.setAttribute("aria-label", "Delete " + task.title);
          remove.addEventListener("click", function () { app.deleteTask(task.id); });
          actions.appendChild(remove);
          card.appendChild(actions);
          cards.appendChild(card);
        });
        column.appendChild(cards);
        board.appendChild(column);
      });
    }

    search.addEventListener("input", drawBoard);
    statusFilter.addEventListener("change", drawBoard);
    priorityFilter.addEventListener("change", drawBoard);
    memberFilter.addEventListener("change", drawBoard);
    drawBoard();
  }

  app.registerPage("tasks", renderTasksPage);
  function initializeTasksPage() { app.startPage("tasks"); }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeTasksPage, { once: true });
  } else {
    initializeTasksPage();
  }
})();

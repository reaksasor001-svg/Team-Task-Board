(function () {
  const app = window.TeamTaskBoard;
  const el = app.helpers.el;

  function renderTasksPage(root) {
    const params = new URLSearchParams(window.location.search);
    const selectedTeamId = params.get("team");
    const projectScoped = Boolean(selectedTeamId);
    const selectedMember = projectScoped ? null : params.get("member");
    const selectedTeam = selectedTeamId
      ? app.getTeams().find(function (team) { return String(team.id) === String(selectedTeamId); })
      : null;
    const header = app.helpers.pageHeader(
      selectedTeam ? selectedTeam.name : (projectScoped ? "Project not found" : "My Tasks"),
      selectedTeam ? "Tasks for this project." : (projectScoped ? "This project is unavailable." : "See task ownership, deadlines, and progress at a glance."),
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

    const scopeTasks = app.getTasks().filter(function (task) {
      return !projectScoped || (selectedTeam && String(task.teamId) === String(selectedTeam.id));
    });
    if (scopeTasks.length === 0 && (!projectScoped || selectedTeam)) {
      const emptyProject = el("section", "task-project-empty");
      emptyProject.appendChild(el("h2", "", "No tasks yet"));
      emptyProject.appendChild(el("p", "", selectedTeam
        ? "Add the first task to " + selectedTeam.name + "."
        : "Create a task to get started."));
      if (selectedTeam) {
        const addTask = el("button", "primary", "Add Task");
        addTask.type = "button";
        addTask.addEventListener("click", function () { app.openTaskForm(selectedTeam.id); });
        emptyProject.appendChild(addTask);
      }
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
    app.getMembers().forEach(function (member) {
      const option = el("option", "", member);
      option.value = member;
      memberFilter.appendChild(option);
    });
    if (selectedMember && app.getMembers().indexOf(selectedMember) === -1) {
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
      const filtered = app.getTasks().filter(function (task) {
        const searchableText = [task.title, task.description, task.assignee].join(" ").toLowerCase();
        const taskEmail = String(task.assigneeEmail || task.assigneeId || "").trim().toLowerCase();
        const matchesSelectedMember = !memberFilter.value ||
          task.assignee === memberFilter.value ||
          taskEmail === memberFilter.value.trim().toLowerCase();
        const matchesProject = !projectScoped ||
          Boolean(selectedTeam && String(task.teamId) === String(selectedTeam.id));
        const canViewProjectTask = !projectScoped ||
          Boolean(selectedTeam && (
            app.isProjectOwner(selectedTeam.id) || app.isAssignedToCurrentUser(task)
          ));
        return (!query || searchableText.indexOf(query) !== -1) &&
          matchesProject &&
          canViewProjectTask &&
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
          if (!projectScoped) {
            card.appendChild(el("p", "task-card-project", app.getTeamName(task.teamId)));
          }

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

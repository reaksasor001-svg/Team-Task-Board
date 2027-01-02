(function () {
  const app = window.TeamTaskBoard;
  const el = app.helpers.el;
  const teamsKey = "teamTaskBoard.teams.v1";
  const invitationsKey = "teamTaskBoard.invitations.v1";
  let storageListenerAdded = false;
  let teamRefreshPromise = null;
  let forceTeamRefreshQueued = false;
  let teamRefreshStarted = false;
  const API_URL = "http://123.108.252.178:5000/api";

  async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_URL}${endpoint}`, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + app.currentToken(),
        ...options.headers
      }
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "API request failed");
    }

    return data;
  }
  function readList(key) {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(value)) throw new TypeError("Expected a list in local storage: " + key);
    return value;
  }

  function writeList(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function mergeTeamResponse(teamResponse, savedTeams) {
    if (!Array.isArray(teamResponse)) throw new TypeError("Expected the teams API to return a list.");
    const teams = [];
    teamResponse.forEach(function (team) {
      const teamId = String(team._id || team.id || "");
      if (!teamId) return;
      const savedTeam = savedTeams.find(function (item) { return String(item.id) === teamId; });
      const memberEmails = [];
      (team.members || []).forEach(function (member) {
        const memberEmail = String(member.email || "").trim().toLowerCase();
        if (memberEmail && memberEmails.indexOf(memberEmail) === -1) memberEmails.push(memberEmail);
      });
      (savedTeam && savedTeam.memberEmails || []).forEach(function (memberEmail) {
        const normalizedEmail = String(memberEmail).trim().toLowerCase();
        if (normalizedEmail && memberEmails.indexOf(normalizedEmail) === -1) memberEmails.push(normalizedEmail);
      });
      teams.push({
        id: teamId,
        name: team.name || (savedTeam && savedTeam.name) || "Team",
        description: team.description || (savedTeam && savedTeam.description) || "",
        ownerEmail: String(team.createdBy && team.createdBy.email || (savedTeam && savedTeam.ownerEmail) || "").trim().toLowerCase(),
        memberEmails: memberEmails,
        createdAt: team.createdAt || (savedTeam && savedTeam.createdAt),
        code: team.code || (savedTeam && savedTeam.code) || makeInviteCode(savedTeams.concat(teams))
      });
    });
    savedTeams.forEach(function (team) {
      if (!teams.some(function (item) { return String(item.id) === String(team.id); })) {
        teams.push(team);
      }
    });
    return teams;
  }

  function refreshTeamsInBackground(root, force) {
    if (teamRefreshPromise) {
      if (force) forceTeamRefreshQueued = true;
      return;
    }
    if (teamRefreshStarted && !force) return;
    teamRefreshStarted = true;

    teamRefreshPromise = apiRequest("/teams").then(function (teamResponse) {
      const savedTeams = readList(teamsKey);
      const refreshedTeams = mergeTeamResponse(teamResponse, savedTeams);
      if (JSON.stringify(savedTeams) === JSON.stringify(refreshedTeams)) return;

      writeList(teamsKey, refreshedTeams);
      if (root.isConnected && document.body.dataset.page === "members") {
        root.textContent = "";
        renderMembersPage(root);
      }
    }).catch(function (error) {
      teamRefreshStarted = false;
      console.error("Could not refresh team list in the background:", error);
    }).then(function () {
      teamRefreshPromise = null;
      if (forceTeamRefreshQueued) {
        forceTeamRefreshQueued = false;
        refreshTeamsInBackground(root, true);
      }
    });
  }

  function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function makeInviteCode(teams) {
    let code;
    do {
      code = "TEAM-" + Math.random().toString(36).slice(2, 8).toUpperCase();
    } while (teams.some(function (team) { return team.code === code; }));
    return code;
  }

  function formatDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "recently" : date.toLocaleDateString();
  }

  function appendInvitationHeading(panel, title, count) {
    const heading = el("div", "invitation-panel-heading");
    heading.appendChild(el("h2", "", title));
    heading.appendChild(el("span", "invitation-total", count));
    panel.appendChild(heading);
  }

  function openForm(root, title, description, fields, submitLabel, onSubmit) {
    const dialog = el("dialog", "member-dialog");
    dialog.setAttribute("aria-label", title);
    const heading = el("div", "member-dialog-heading");
    const headingCopy = el("div");
    headingCopy.appendChild(el("h2", "", title));
    headingCopy.appendChild(el("p", "", description));
    heading.appendChild(headingCopy);
    const close = el("button", "member-dialog-close", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Close dialog");
    close.addEventListener("click", function () { dialog.close(); });
    heading.appendChild(close);
    dialog.appendChild(heading);

    const form = el("form", "member-dialog-form");
    fields.forEach(function (field) {
      const fieldGroup = el("div", "member-field");
      const label = el("label", "", field.label);
      label.htmlFor = field.userPicker ? field.name + "Search" : field.name;
      fieldGroup.appendChild(label);
      let control;
      if (field.userPicker) {
        control = el("input");
        control.type = "hidden";
        control.name = field.name;
        control.id = field.name;
        control.required = field.required !== false;
        fieldGroup.appendChild(control);

        const search = el("input");
        search.type = "search";
        search.id = field.name + "Search";
        search.placeholder = field.placeholder || "Search by name or email";
        search.setAttribute("aria-label", field.searchLabel || field.label);
        search.setAttribute("aria-controls", field.name + "Matches");
        search.setAttribute("aria-autocomplete", "list");
        fieldGroup.appendChild(search);

        const matches = el("div", "member-email-matches");
        matches.id = field.name + "Matches";
        matches.setAttribute("role", "listbox");
        matches.hidden = true;
        fieldGroup.appendChild(matches);

        function drawUserOptions(showList) {
          matches.textContent = "";
          const teamSelected = !field.dependsOn || Boolean(form.elements[field.dependsOn].value);
          search.disabled = !teamSelected;
          search.placeholder = teamSelected
            ? (field.placeholder || "Search by name or email")
            : "Choose a team first";
          matches.hidden = !teamSelected || !showList;
          search.setAttribute("aria-expanded", String(!matches.hidden));
          if (!teamSelected || !showList) return;

          const available = field.getOptions(form);
          const query = search.value.trim().toLowerCase();
          const visible = available.filter(function (user) {
            return !query || (user.name + " " + user.email).toLowerCase().indexOf(query) !== -1;
          });
          if (!visible.length) {
            matches.appendChild(el("p", "member-email-match-empty",
              available.length ? "No users match your search." : "No registered users found."));
            return;
          }

          visible.forEach(function (user) {
            const option = el("button", "member-email-match" + (control.value === user.value ? " is-selected" : ""));
            option.type = "button";
            option.disabled = Boolean(user.disabled);
            option.setAttribute("role", "option");
            option.setAttribute("aria-selected", String(control.value === user.value));
            option.appendChild(el("strong", "", user.name));
            option.appendChild(el("span", "", user.email + (user.status ? " - " + user.status : "")));
            option.addEventListener("click", function () {
              control.value = user.value;
              search.value = user.name + " (" + user.email + ")";
              matches.hidden = true;
              search.setAttribute("aria-expanded", "false");
            });
            matches.appendChild(option);
          });
        }

        search.addEventListener("focus", function () {
          if (control.value) {
            control.value = "";
            search.value = "";
          }
          drawUserOptions(true);
        });
        search.addEventListener("input", function () {
          control.value = "";
          drawUserOptions(true);
        });
        if (field.dependsOn) {
          form.elements[field.dependsOn].addEventListener("change", function () {
            control.value = "";
            search.value = "";
            drawUserOptions(search === document.activeElement);
          });
        }
        drawUserOptions(false);
      } else if (field.options) {
        control = el("select");
        field.options.forEach(function (item) {
          const option = el("option", "", item.label);
          option.value = item.value;
          control.appendChild(option);
        });
      } else {
        control = el("input");
        control.type = field.type || "text";
        control.placeholder = field.placeholder || "";
      }
      if (!field.userPicker) {
        control.name = field.name;
        control.id = field.name;
        control.required = field.required !== false;
        fieldGroup.appendChild(control);
      }
      form.appendChild(fieldGroup);
    });

    const error = el("p", "member-form-error");
    error.setAttribute("role", "alert");
    form.appendChild(error);
    const submit = el("button", "primary full", submitLabel);
    submit.type = "submit";
    form.appendChild(submit);
    form.addEventListener("submit", async function (event) {
      event.preventDefault();

      const values = {};
      fields.forEach(function (field) {
        values[field.name] = form.elements[field.name].value;
      });

      error.textContent = "";

      try {
        const success = await onSubmit(values, error);

        if (success) {
          dialog.close();
          app.refreshPage();
        }
      } catch (err) {
        error.textContent = err.message || "Something went wrong.";
      }
    });
    dialog.appendChild(form);
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) dialog.close();
    });
    root.appendChild(dialog);
    dialog.showModal();
  }

  function renderProjectMembers(root, teamId) {
    const team = app.getTeamDetails(teamId);
    if (!team) {
      root.appendChild(el("p", "muted", "This project is unavailable."));
      return;
    }

    const currentEmail = String(app.currentEmail() || "").trim().toLowerCase();
    const isOwner = team.ownerEmail === currentEmail;
    const users = readList("users");
    const invitations = readList(invitationsKey);
    const heading = el("div", "project-member-toolbar");
    heading.appendChild(el("h2", "", "Project members"));
    if (isOwner) {
      const inviteButton = el("button", "primary", "Invite Member");
      inviteButton.type = "button";
      inviteButton.addEventListener("click", function () {
        openProjectInviteForm(root, team, users, invitations, currentEmail);
      });
      heading.appendChild(inviteButton);
    }
    root.appendChild(heading);

    const memberEmails = (team.memberEmails || []).slice();
    if (team.ownerEmail && memberEmails.indexOf(team.ownerEmail) === -1) {
      memberEmails.unshift(team.ownerEmail);
    }
    const uniqueEmails = Array.from(new Set(memberEmails.map(function (email) {
      return String(email || "").trim().toLowerCase();
    }).filter(Boolean)));
    const grid = el("div", "project-member-grid");
    if (!uniqueEmails.length) {
      grid.appendChild(el("p", "muted", "No members are listed for this project."));
    }

    uniqueEmails.forEach(function (email) {
      const user = users.find(function (item) {
        return String(item.email || "").trim().toLowerCase() === email;
      });
      const name = email === currentEmail
        ? app.currentUser()
        : String(user && user.name || email);
      const card = el("article", "project-member-card");
      const picture = localStorage.getItem("avatar:" + email);
      const avatar = el("div", "project-member-avatar", picture ? "" :
        (String(name || "?").trim().charAt(0).toUpperCase() || "?"));
      avatar.setAttribute("role", "img");
      avatar.setAttribute("aria-label", name + " profile picture");
      if (picture) {
        avatar.style.backgroundImage = "url(" + picture + ")";
        avatar.classList.add("has-picture");
      }
      const identity = el("div", "project-member-identity");
      identity.appendChild(el("strong", "", name || email));
      identity.appendChild(el("span", "", email));
      const role = team.ownerEmail === email ? "Project owner" :
        (email === currentEmail ? "You" : "Member");
      card.appendChild(avatar);
      card.appendChild(identity);
      card.appendChild(el("span", "project-member-role", role));
      grid.appendChild(card);
    });
    root.appendChild(grid);
  }

  function openProjectInviteForm(root, team, users, invitations, currentEmail) {
    const joinedEmails = new Set((team.memberEmails || []).map(function (email) {
      return String(email || "").trim().toLowerCase();
    }));
    if (team.ownerEmail) joinedEmails.add(team.ownerEmail);
    const pendingEmails = new Set(invitations.filter(function (invitation) {
      return String(invitation.teamId) === String(team.id) &&
        invitation.status === "pending";
    }).map(function (invitation) {
      return String(invitation.email || "").trim().toLowerCase();
    }));
    const registeredUsers = users.map(function (user) {
      return {
        name: String(user.name || user.email || ""),
        email: String(user.email || "").trim().toLowerCase()
      };
    }).filter(function (user, index, all) {
      return user.email && user.email !== currentEmail &&
        all.findIndex(function (item) { return item.email === user.email; }) === index;
    });

    openForm(
      root,
      "Invite a member",
      "Choose a registered user to invite to " + team.name + ".",
      [{
        name: "inviteEmail",
        label: "Registered user",
        placeholder: "Search by name or email",
        userPicker: true,
        getOptions: function () {
          return registeredUsers.map(function (user) {
            const joined = joinedEmails.has(user.email);
            const pending = !joined && pendingEmails.has(user.email);
            return {
              value: user.email,
              name: user.name,
              email: user.email,
              status: joined ? "joined" : pending ? "pending" : "",
              disabled: joined || pending
            };
          });
        }
      }],
      "Send Invitation",
      function (values, error) {
        const inviteEmail = String(values.inviteEmail || "").trim().toLowerCase();
        if (!registeredUsers.some(function (user) { return user.email === inviteEmail; }) ||
            inviteEmail === currentEmail) {
          error.textContent = "Choose a registered user to invite.";
          return false;
        }
        if (joinedEmails.has(inviteEmail)) {
          error.textContent = "This user is already a member of this project.";
          return false;
        }
        if (pendingEmails.has(inviteEmail)) {
          error.textContent = "This user already has a pending invitation.";
          return false;
        }

        invitations.push({
          id: makeId(),
          teamId: team.id,
          teamName: team.name,
          email: inviteEmail,
          invitedBy: app.currentUser(),
          status: "pending",
          createdAt: Date.now()
        });
        writeList(invitationsKey, invitations);
        return true;
      }
    );
  }

  function renderMembersPage(root) {
    root.appendChild(app.helpers.pageHeader("Team Members", "Manage your team, invite classmates, and balance workloads."));

    const email = app.currentEmail().trim().toLowerCase();
    const currentUser = app.currentUser() || "User";
    const teams = readList(teamsKey);
    const invitations = readList(invitationsKey);
    const users = readList("users");
    const registeredUsers = [];
    users.forEach(function (user) {
      const userEmail = String(user.email || "").trim().toLowerCase();
      if (!userEmail || registeredUsers.some(function (item) { return item.email === userEmail; })) return;
      registeredUsers.push({
        name: String(user.name || userEmail),
        email: userEmail
      });
    });
    const tasks = app.getTasks();
    const visibleTeamIds = new Set(app.getTeams().map(function (team) { return String(team.id); }));
    const activeTeams = teams.filter(function (team) { return visibleTeamIds.has(String(team.id)); });
    const inviteableTeams = activeTeams.filter(function (team) { return team.ownerEmail === email; });

    function tasksForMember(member) {
      const memberEmail = String(member.email || "").trim().toLowerCase();
      const memberId = String(member.id || "");
      const memberName = String(member.name || "").trim().toLowerCase();
      return app.getTasks().filter(function (task) {
        const taskAssigneeId = String(task.assigneeId || "");
        const taskEmail = String(task.assigneeEmail ||
          (taskAssigneeId.indexOf("@") !== -1 ? taskAssigneeId : "")).trim().toLowerCase();
        if (memberEmail && taskEmail) return taskEmail === memberEmail;
        if (memberId && taskAssigneeId && taskAssigneeId.indexOf("@") === -1) {
          return taskAssigneeId === memberId;
        }
        const taskAssignee = String(task.assignee || "").trim().toLowerCase();
        return taskAssignee === memberName || Boolean(memberEmail && taskAssignee === memberEmail);
      });
    }

    function openTasksPanel(title, panelTasks, fullPageUrl, opener) {
      const backdrop = el("div", "member-task-panel-backdrop");
      const panel = el("aside", "member-task-panel");
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      panel.setAttribute("aria-labelledby", "member-task-panel-title");

      const header = el("div", "member-task-panel-header");
      header.appendChild(el("h2", "", title)).id = "member-task-panel-title";
      const closeButton = el("button", "member-task-panel-close", "×");
      closeButton.type = "button";
      closeButton.setAttribute("aria-label", "Close tasks panel");
      header.appendChild(closeButton);
      panel.appendChild(header);

      const taskList = el("div", "member-task-panel-list");
      const statusLabels = {
        todo: "To Do",
        progress: "In Progress",
        review: "Review",
        done: "Done"
      };
      if (!panelTasks.length) {
        taskList.appendChild(el("p", "member-task-panel-empty", "No tasks yet"));
      }
      panelTasks.forEach(function (task) {
        const card = el("article", "member-task-panel-task");
        card.appendChild(el("h3", "", task.title || "Untitled task"));
        const assigneeEmail = String(task.assigneeEmail ||
          (String(task.assigneeId || "").indexOf("@") !== -1 ? task.assigneeId : "")).trim();
        let assignee = String(task.assignee || assigneeEmail || "Unassigned");
        if (assigneeEmail && assignee.toLowerCase() !== assigneeEmail.toLowerCase()) {
          assignee += " (" + assigneeEmail + ")";
        }
        [
          ["Assigned to", assignee],
          ["Status", statusLabels[task.status] || task.status || "To Do"],
          ["Priority", task.priority || "Medium"],
          ["Due date", task.due ? app.helpers.fmtDate(app.helpers.parseDate(task.due)) : "No due date"]
        ].forEach(function (detail) {
          const row = el("div", "member-task-panel-detail");
          row.appendChild(el("span", "", detail[0]));
          row.appendChild(el("strong", "", String(detail[1])));
          card.appendChild(row);
        });
        taskList.appendChild(card);
      });
      panel.appendChild(taskList);

      const footer = el("div", "member-task-panel-footer");
      const fullPageLink = el("a", "member-task-panel-open", "Open full page");
      fullPageLink.href = fullPageUrl;
      footer.appendChild(fullPageLink);
      panel.appendChild(footer);
      backdrop.appendChild(panel);
      root.appendChild(backdrop);

      let closing = false;
      const previousFocus = opener || document.activeElement;
      function closePanel() {
        if (closing) return;
        closing = true;
        document.removeEventListener("keydown", handleKeydown);
        backdrop.classList.remove("is-open");
        window.setTimeout(function () {
          backdrop.remove();
          if (previousFocus && previousFocus.isConnected) previousFocus.focus();
        }, 200);
      }
      function handleKeydown(event) {
        if (event.key === "Escape") closePanel();
      }
      closeButton.addEventListener("click", closePanel);
      backdrop.addEventListener("click", function (event) {
        if (event.target === backdrop) closePanel();
      });
      document.addEventListener("keydown", handleKeydown);
      closeButton.focus();
      window.requestAnimationFrame(function () { backdrop.classList.add("is-open"); });
    }

    if (!storageListenerAdded) {
      window.addEventListener("storage", function (event) {
        if (event.key === teamsKey || event.key === invitationsKey) app.refreshPage();
      });
      storageListenerAdded = true;
    }

    const actions = el("div", "member-actions");
    const createTeamButton = el("button", "member-action-button", "+ Create Team");
    createTeamButton.type = "button";
    const joinTeamButton = el("button", "member-action-button join-team", "+ Join Team");
    joinTeamButton.type = "button";
    const inviteButton = el("button", "member-action-button invite-member", "+ Invite Member");
    inviteButton.type = "button";
    inviteButton.title = "Invite someone to your team";
    actions.appendChild(createTeamButton);
    actions.appendChild(joinTeamButton);
    actions.appendChild(inviteButton);
    root.appendChild(actions);

    const teamList = el("div", "team-workspace-list");
    if (!activeTeams.length) {
      const emptyTeam = el("section", "team-empty");
      emptyTeam.appendChild(el("strong", "", "Your team workspace starts here"));
      emptyTeam.appendChild(el("p", "", "Create a team or join one with an invite code to organize members and invitations."));
      teamList.appendChild(emptyTeam);
    }

    activeTeams.forEach(function (team) {
      const card = el("article", "team-workspace-card");
      const projectUrl = "myTasks.html?team=" + encodeURIComponent(team.id) + "&tab=tasks";
      card.tabIndex = 0;
      card.setAttribute("role", "link");
      card.setAttribute("aria-label", "Open project " + team.name);
      card.addEventListener("click", function (event) {
        if (event.target.closest("button, a")) return;
        window.location.href = projectUrl;
      });
      card.addEventListener("keydown", function (event) {
        if (event.target !== card || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        window.location.href = projectUrl;
      });
      const heading = el("div", "team-workspace-heading");
      const titleArea = el("div", "team-workspace-title");
      titleArea.appendChild(el("h2", "", team.name));
      titleArea.appendChild(el("span", "team-active-badge", "Active Team"));
      heading.appendChild(titleArea);
      const memberCount = (team.memberEmails || []).length;
      heading.appendChild(el("span", "team-member-total", memberCount + " member" + (memberCount === 1 ? "" : "s")));
      card.appendChild(heading);
      card.appendChild(el("p", "team-description", team.description || "A shared workspace for tasks and team progress."));

      const footer = el("div", "team-workspace-footer");
      const codeArea = el("div", "team-code-area");
      codeArea.appendChild(el("span", "team-code-label", "Invite Code"));
      codeArea.appendChild(el("code", "team-code", team.code));
      const copyButton = el("button", "team-copy-button", "Copy");
      copyButton.type = "button";
      copyButton.setAttribute("aria-label", "Copy team invite code");
      copyButton.addEventListener("click", function (event) {
        event.stopPropagation();
        function copyFallback() { window.prompt("Copy this team invite code", team.code); }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(team.code).then(function () {
            copyButton.textContent = "Copied";
            window.setTimeout(function () { copyButton.textContent = "Copy"; }, 1600);
          }, copyFallback);
        } else {
          copyFallback();
        }
      });
      codeArea.appendChild(copyButton);
      footer.appendChild(codeArea);
      const chatLink = el("a", "team-chat-link", "Group Chat");
      chatLink.href = "myTasks.html?team=" + encodeURIComponent(team.id) + "&tab=chat";
      chatLink.addEventListener("click", function (event) { event.stopPropagation(); });
      footer.appendChild(chatLink);
      const openTasks = el("button", "team-open-tasks", "Open Tasks");
      openTasks.type = "button";
      openTasks.addEventListener("click", function (event) {
        event.stopPropagation();
        window.location.href = projectUrl;
      });
      footer.appendChild(openTasks);
      card.appendChild(footer);
      teamList.appendChild(card);
    });
    root.appendChild(teamList);

    const memberMap = new Map();
    activeTeams.forEach(function (team) {
      team.memberEmails.forEach(function (memberEmail) {
        const account = users.find(function (user) { return user.email === memberEmail; });
        const name = account ? account.name : memberEmail === email ? currentUser : memberEmail;
        const existing = memberMap.get(name.toLowerCase());
        const isOwner = team.ownerEmail === memberEmail;
        if (!existing || isOwner) {
          memberMap.set(name.toLowerCase(), {
            name: name,
            email: memberEmail,
            id: account && String(account.id || account._id || ""),
            role: isOwner ? "Leader" : "Member"
          });
        }
      });
    });
    app.getMembers().forEach(function (name) {
      if (!memberMap.has(name.toLowerCase())) {
        memberMap.set(name.toLowerCase(), {
          name: name,
          email: name === currentUser ? email : "",
          id: name === currentUser ? app.currentUserId() : "",
          role: name === currentUser ? "You" : "Task assignee"
        });
      }
    });

    const members = Array.from(memberMap.values()).map(function (member) {
      const assigned = tasksForMember(member);
      const completed = assigned.filter(function (task) { return task.status === "done"; }).length;
      const overdue = assigned.filter(function (task) {
        return task.status !== "done" && task.due && app.helpers.isOverdue(task);
      }).length;
      return {
        name: member.name,
        email: member.email,
        id: member.id,
        role: member.role,
        assigned: assigned,
        completed: completed,
        overdue: overdue,
        completion: assigned.length ? Math.round(completed / assigned.length * 100) : 0
      };
    }).sort(function (a, b) { return a.name.localeCompare(b.name); });

    const overdueCount = members.reduce(function (total, member) { return total + member.overdue; }, 0);
    const workloadCounts = members.map(function (member) { return member.assigned.length; });
    const maxWorkload = workloadCounts.length ? Math.max.apply(null, workloadCounts) : 0;
    const minWorkload = workloadCounts.length ? Math.min.apply(null, workloadCounts) : 0;
    const busiestMember = members.find(function (member) { return member.assigned.length === maxWorkload; });
    const workloadAlert = el("section", "member-workload-alert" + (overdueCount ? " has-overdue" : ""));
    const alertIcon = el("span", "member-alert-icon", overdueCount ? "!" : "⚖");
    alertIcon.setAttribute("aria-hidden", "true");
    workloadAlert.appendChild(alertIcon);
    const alertCopy = el("div", "member-alert-copy");
    if (overdueCount) {
      alertCopy.appendChild(el("strong", "", "Workload overview: tasks need attention"));
      alertCopy.appendChild(el("p", "", overdueCount + " overdue task" + (overdueCount === 1 ? "" : "s") + " across your team."));
    } else if (tasks.length && busiestMember && maxWorkload >= 3 && maxWorkload - minWorkload >= 2) {
      alertCopy.appendChild(el("strong", "", "Workload overview: unequal progress detected"));
      alertCopy.appendChild(el("p", "", busiestMember.name + " has " + maxWorkload + " assigned tasks. Consider rebalancing work across the team."));
    } else {
      alertCopy.appendChild(el("strong", "", "Workload overview: looking balanced"));
      alertCopy.appendChild(el("p", "", tasks.length
        ? "No overdue tasks. Keep sharing progress and completing work together."
        : "Assign tasks to teammates to see workload and progress here."));
    }
    workloadAlert.appendChild(alertCopy);
    const average = members.length ? (tasks.length / members.length).toFixed(1) : "0";
    workloadAlert.appendChild(el("span", "member-alert-count", "Avg: " + average + " tasks / member"));
    root.appendChild(workloadAlert);

    const toolbar = el("div", "member-toolbar");
    const search = el("input");
    search.type = "search";
    search.placeholder = "Search team members...";
    search.setAttribute("aria-label", "Search team members");
    const filter = el("select");
    filter.setAttribute("aria-label", "Filter team members");
    [["all", "All members"], ["assigned", "With assigned tasks"], ["overdue", "Needs attention"]].forEach(function (item) {
      const option = el("option", "", item[1]);
      option.value = item[0];
      filter.appendChild(option);
    });
    toolbar.appendChild(search);
    toolbar.appendChild(filter);
    root.appendChild(toolbar);

    const grid = el("div", "member-grid");
    root.appendChild(grid);
    drawMembers();

    const invitationPanels = el("div", "member-invitation-panels");
    invitationPanels.appendChild(buildPendingInvitations());
    invitationPanels.appendChild(buildReceivedInvitations());
    root.appendChild(invitationPanels);

    function openCreateTeamForm() {
      openForm(root, "Create a team", "Set up a shared workspace and invite your classmates.", [
        { name: "name", label: "Team name", placeholder: "e.g. CS 401 · Group 4", type: "text" },
        { name: "description", label: "Description (optional)", placeholder: "What is this team working on?", type: "text", required: false }
      ], "Create Team", async function (values, error) {
        const name = values.name.trim();
        if (!name) {
          error.textContent = "Enter a team name to continue.";
          return false;
        }
        await apiRequest("/teams", {
          method: "POST",
          body: JSON.stringify({
            name: name,
            description: values.description.trim()
          })
        });
        refreshTeamsInBackground(root, true);

        return true;
      });
    }

    createTeamButton.addEventListener("click", function () {
      openCreateTeamForm();
    });

    joinTeamButton.addEventListener("click", function () {
      openForm(root, "Join a team", "Enter the invite code shared by a team member.", [
        { name: "code", label: "Invite code", placeholder: "TEAM-ABC123", type: "text" }
      ], "Join Team", function (values, error) {
        const code = values.code.trim().toUpperCase();
        const team = teams.find(function (item) { return item.code.toUpperCase() === code; });
        if (!team) {
          error.textContent = "We couldn't find a team with that invite code.";
          return false;
        }
        team.memberEmails = team.memberEmails || [];
        if (team.memberEmails.indexOf(email) !== -1) {
          error.textContent = "You're already a member of this team.";
          return false;
        }
        team.memberEmails.push(email);
        invitations.forEach(function (invitation) {
          if (invitation.teamId === team.id && invitation.email === email && invitation.status === "pending") {
            invitation.status = "accepted";
          }
        });
        writeList(teamsKey, teams);
        writeList(invitationsKey, invitations);
        return true;
      });
    });


    inviteButton.addEventListener("click", function () {
      const fields = [
        {
          name: "teamId",
          label: "Team",
          options: [{ value: "", label: "Choose a team" }].concat(inviteableTeams.map(function (team) {
            return { value: team.id, label: team.name };
          }))
        },
        {
          name: "inviteEmail",
          label: "Registered user",
          placeholder: "Search by name or email",
          userPicker: true,
          dependsOn: "teamId",
          getOptions: function (form) {
            const team = inviteableTeams.find(function (item) {
              return String(item.id) === String(form.elements.teamId.value);
            });
            if (!team) return [];
            const joinedEmails = new Set((team.memberEmails || []).map(function (memberEmail) {
              return String(memberEmail).trim().toLowerCase();
            }));
            const pendingEmails = new Set(invitations.filter(function (invitation) {
              return String(invitation.teamId) === String(team.id) &&
                invitation.status === "pending";
            }).map(function (invitation) {
              return String(invitation.email || "").trim().toLowerCase();
            }));
            return registeredUsers.filter(function (user) {
              return user.email !== email;
            }).map(function (user) {
              const joined = joinedEmails.has(user.email);
              const pending = !joined && pendingEmails.has(user.email);
              return {
                value: user.email,
                name: user.name,
                email: user.email,
                status: joined ? "joined" : pending ? "pending" : "",
                disabled: joined || pending
              };
            });
          }
        }
      ];

      openForm(
        root,
        "Invite a member",
        "Choose a team, then search or select a registered user. Joined and pending users are disabled.",
        fields,
        "Send Invitation",
        function (values, error) {
          const inviteEmail = values.inviteEmail.trim().toLowerCase();
          if (!inviteableTeams.length) {
            error.textContent = "Create or own a team before sending an invitation.";
            return false;
          }

          const team = inviteableTeams.find(function (item) {
            return item.id === values.teamId;
          });

          if (!team) {
            error.textContent = "Choose a team before sending the invitation.";
            return false;
          }

          const invitee = registeredUsers.find(function (user) { return user.email === inviteEmail; });
          if (!invitee || inviteEmail === email) {
            error.textContent = "Choose a registered user to invite.";
            return false;
          }
          if ((team.memberEmails || []).some(function (memberEmail) {
            return String(memberEmail).trim().toLowerCase() === inviteEmail;
          })) {
            error.textContent = "This user is already in the selected team.";
            return false;
          }
          if (invitations.some(function (invitation) {
            return String(invitation.teamId) === String(team.id) &&
              String(invitation.email || "").trim().toLowerCase() === inviteEmail &&
              invitation.status === "pending";
          })) {
            error.textContent = "This user already has a pending invitation to this team.";
            return false;
          }

          invitations.push({
            id: makeId(),
            teamId: team.id,
            teamName: team.name,
            email: inviteEmail,
            invitedBy: currentUser,
            status: "pending",
            createdAt: Date.now()
          });
          writeList(invitationsKey, invitations);
          return true;
        }
      );
    });


    search.addEventListener("input", drawMembers);
    filter.addEventListener("change", drawMembers);

    function drawMembers() {
      grid.textContent = "";
      const query = search.value.trim().toLowerCase();
      const visibleMembers = members.filter(function (member) {
        const matchesSearch = !query || member.name.toLowerCase().indexOf(query) !== -1;
        const matchesFilter = filter.value === "all" ||
          (filter.value === "assigned" && member.assigned.length > 0) ||
          (filter.value === "overdue" && member.overdue > 0);
        return matchesSearch && matchesFilter;
      });

      if (!visibleMembers.length) {
        const empty = el("div", "member-empty");
        empty.appendChild(el("strong", "", members.length ? "No members match these filters" : "No team members yet"));
        empty.appendChild(el("p", "", members.length
          ? "Try another search or filter."
          : "Create a team or assign a task to someone to build your team list."));
        grid.appendChild(empty);
        return;
      }

      visibleMembers.forEach(function (member) {
        const card = el("article", "member-card");
        const heading = el("div", "member-card-heading");
        const avatar = el("div", "member-avatar", member.name.trim().charAt(0).toUpperCase() || "?");
        avatar.setAttribute("aria-hidden", "true");
        heading.appendChild(avatar);

        const identity = el("div", "member-identity");
        identity.appendChild(el("h3", "", member.name));
        identity.appendChild(el("p", "", member.name === currentUser ? "You · Team member" : "Team member"));
        heading.appendChild(identity);
        heading.appendChild(el("span", "member-role" + (member.role === "Leader" || member.role === "You" ? " is-you" : ""), member.role));
        card.appendChild(heading);

        const stats = el("div", "member-card-stats");
        [
          { label: "Assigned", value: member.assigned.length },
          { label: "Completed", value: member.completed },
          { label: "Pending", value: member.assigned.length - member.completed }
        ].forEach(function (item) {
          const stat = el("div", "member-card-stat");
          stat.appendChild(el("strong", "", String(item.value)));
          stat.appendChild(el("span", "", item.label));
          stats.appendChild(stat);
        });
        card.appendChild(stats);

        const progressHeading = el("div", "member-progress-heading");
        progressHeading.appendChild(el("span", "", "Individual Progress"));
        progressHeading.appendChild(el("strong", "", member.completion + "%"));
        card.appendChild(progressHeading);
        const progress = el("div", "member-progress");
        progress.setAttribute("role", "progressbar");
        progress.setAttribute("aria-label", member.name + " task completion");
        progress.setAttribute("aria-valuemin", "0");
        progress.setAttribute("aria-valuemax", "100");
        progress.setAttribute("aria-valuenow", String(member.completion));
        const fill = el("span");
        fill.style.width = member.completion + "%";
        progress.appendChild(fill);
        card.appendChild(progress);

        const footer = el("div", "member-card-footer");
        footer.appendChild(member.overdue
          ? el("span", "member-health needs-attention", member.overdue + " overdue")
          : el("span", "member-health on-track", member.assigned.length ? "On Track" : "No tasks yet"));
        const viewTasks = el("a", "member-view-tasks", "View Tasks");
        const memberTasksUrl = "myTasks.html?member=" + encodeURIComponent(member.name);
        viewTasks.href = memberTasksUrl;
        viewTasks.addEventListener("click", function (event) {
          if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          openTasksPanel(member.name + "'s Tasks", tasksForMember(member), memberTasksUrl, event.currentTarget);
        });
        footer.appendChild(viewTasks);
        const ownedTeam = activeTeams.find(function (team) {
          return team.ownerEmail === email && team.memberEmails.indexOf(member.email) !== -1;
        });
        if (member.email && member.email !== email && member.role !== "Task assignee" && ownedTeam) {
          const remove = el("button", "member-remove-button", "Remove");
          remove.type = "button";
          remove.addEventListener("click", function () {
            ownedTeam.memberEmails = ownedTeam.memberEmails.filter(function (item) { return item !== member.email; });
            invitations.forEach(function (invitation) {
              if (invitation.teamId === ownedTeam.id && invitation.email === member.email && invitation.status === "pending") {
                invitation.status = "revoked";
              }
            });
            writeList(teamsKey, teams);
            writeList(invitationsKey, invitations);
            app.refreshPage();
          });
          footer.appendChild(remove);
        }
        card.appendChild(footer);
        grid.appendChild(card);
      });
    }

    function buildPendingInvitations() {
      const panel = el("section", "team-invitation-panel");
      const pendingInvites = invitations.filter(function (invitation) {
        return invitation.status === "pending" && activeTeams.some(function (team) { return team.id === invitation.teamId; });
      });
      appendInvitationHeading(panel, "Pending Invitations", pendingInvites.length + " pending");
      if (!pendingInvites.length) {
        panel.appendChild(el("p", "invitation-empty", "Invitations you send will appear here."));
      }
      pendingInvites.forEach(function (invitation) {
        const team = teams.find(function (item) { return item.id === invitation.teamId; });
        const row = el("div", "invitation-row");
        const details = el("div", "invitation-details");
        details.appendChild(el("strong", "", invitation.email));
        details.appendChild(el("small", "", (team ? team.name : "Team") + " · Invited " + formatDate(invitation.createdAt)));
        row.appendChild(details);
        row.appendChild(el("span", "invitation-state pending", "Pending"));
        if (team && team.ownerEmail === email) {
          const revoke = el("button", "invitation-button revoke", "Revoke");
          revoke.type = "button";
          revoke.addEventListener("click", function () {
            invitation.status = "revoked";
            writeList(invitationsKey, invitations);
            app.refreshPage();
          });
          row.appendChild(revoke);
        }
        panel.appendChild(row);
      });
      return panel;
    }

    function buildReceivedInvitations() {
      const panel = el("section", "team-invitation-panel");
      const receivedInvites = invitations.filter(function (invitation) {
        return invitation.status === "pending" &&
          String(invitation.email || "").trim().toLowerCase() === email;
      });
      appendInvitationHeading(panel, "Team Invitations for You", receivedInvites.length + " pending");
      if (!receivedInvites.length) {
        panel.appendChild(el("p", "invitation-empty", "Invitations sent to your account will appear here."));
      }
      receivedInvites.forEach(function (invitation) {
        const team = teams.find(function (item) { return String(item.id) === String(invitation.teamId); });
        const row = el("div", "received-invitation-row");
        const details = el("div", "invitation-details");
        details.appendChild(el("strong", "", team ? team.name : "Team invitation"));
        details.appendChild(el("small", "", "Invited by " + invitation.invitedBy));
        row.appendChild(details);
        const controls = el("div", "invitation-controls");
        const accept = el("button", "invitation-button accept", "Accept");
        accept.type = "button";
        accept.addEventListener("click", function () {
          if (!team) {
            invitation.status = "revoked";
          } else {
            team.memberEmails = team.memberEmails || [];
            if (team.memberEmails.indexOf(email) === -1) team.memberEmails.push(email);
            invitation.status = "accepted";
          }
          writeList(teamsKey, teams);
          writeList(invitationsKey, invitations);
          app.refreshPage();
        });
        const decline = el("button", "invitation-button decline", "Decline");
        decline.type = "button";
        decline.addEventListener("click", function () {
          invitation.status = "declined";
          writeList(invitationsKey, invitations);
          app.refreshPage();
        });
        controls.appendChild(accept);
        controls.appendChild(decline);
        row.appendChild(controls);
        panel.appendChild(row);
      });
      return panel;
    }

    refreshTeamsInBackground(root, false);
  }

  app.renderProjectMembers = renderProjectMembers;
  app.registerPage("members", renderMembersPage);
  function initializeMembersPage() { app.startPage("members"); }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeMembersPage, { once: true });
  } else {
    initializeMembersPage();
  }
})();

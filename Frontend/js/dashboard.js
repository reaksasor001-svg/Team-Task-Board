function getSessionValue(key) {
  const sessionValue = sessionStorage.getItem(key);
  if (sessionValue) return sessionValue;
  const legacyValue = localStorage.getItem(key);
  if (legacyValue) sessionStorage.setItem(key, legacyValue);
  return legacyValue || "";
}

["currentUser", "currentEmail", "token", "userId", "userRole"].forEach(getSessionValue);
let currentUser = getSessionValue("currentUser");

// Not logged in: go back to the login page
if (!currentUser) {
  window.location.href = "Login.html";
}

const userKey = getSessionValue("currentEmail") || currentUser || "guest";
const TASKS_KEY = "tasks_" + userKey;
const SHARED_TASKS_KEY = "teamTaskBoard.tasks.v1";
const ACTIVITY_KEY = "activity_" + userKey;
const REMINDERS_KEY = "reminders_" + userKey;
const REMINDER_SETTING_KEY = "deadlineReminders_" + userKey;

const DAY = 86400000;
const $ = function (id) { return document.getElementById(id); };
let currentPage = document.body.dataset.page || "dashboard";
const isDashboardPage = currentPage === "dashboard";
const pageRenderers = Object.create(null);
const API_URL = "http://123.108.252.178:5000/api";

async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + getSessionValue("token"),
      ...options.headers
    }
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "API request failed");
  }

  return data;
}
let availableTeams = [];
let taskFormTeamId = "";

async function loadAvailableTeams() {
  try {
    availableTeams = await apiRequest("/teams");

    const select = $("taskTeam");

    if (select) {
      populateTaskProjects(taskFormTeamId || select.value, true);
    }

    if (currentPage === "tasks") {
      renderPage(currentPage);
      renderTaskRows(startOfDay(new Date()));
    } else if (currentPage === "messages") {
      renderPage(currentPage);
    }
  } catch (error) {
    console.error("Could not load teams:", error);
  }
}

function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function getStoredList(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch (error) {
    return [];
  }
}

function getTaskTeams() {
  const savedTeams = getStoredList("teamTaskBoard.teams.v1");
  const teams = availableTeams.map(function (team) {
    const id = String(team._id || team.id);
    const savedTeam = savedTeams.find(function (item) { return String(item.id) === id; });
    const memberEmails = [];
    (team.members || []).forEach(function (member) {
      const email = normalizeEmail(member.email);
      if (email && memberEmails.indexOf(email) === -1) memberEmails.push(email);
    });
    (savedTeam && savedTeam.memberEmails || []).forEach(function (email) {
      const normalized = normalizeEmail(email);
      if (normalized && memberEmails.indexOf(normalized) === -1) memberEmails.push(normalized);
    });

    return {
      id: id,
      name: team.name || (savedTeam && savedTeam.name) || "Team",
      description: team.description || (savedTeam && savedTeam.description) || "",
      code: team.code || (savedTeam && savedTeam.code) || "",
      owner: team.createdBy || null,
      ownerEmail: normalizeEmail(team.createdBy && team.createdBy.email || (savedTeam && savedTeam.ownerEmail)),
      members: team.members || [],
      memberEmails: memberEmails
    };
  });

  savedTeams.forEach(function (team) {
    const id = String(team.id || "");
    if (!id || teams.some(function (item) { return item.id === id; })) return;
    const memberEmails = (team.memberEmails || []).map(normalizeEmail).filter(Boolean);
    const email = normalizeEmail(getSessionValue("currentEmail"));
    if (normalizeEmail(team.ownerEmail) !== email && memberEmails.indexOf(email) === -1) return;
    teams.push({
      id: id,
      name: team.name || "Team",
      description: team.description || "",
      code: team.code || "",
      owner: null,
      ownerEmail: normalizeEmail(team.ownerEmail),
      members: [],
      memberEmails: memberEmails
    });
  });
  return teams;
}

function getVisibleTeams() {
  const email = normalizeEmail(getSessionValue("currentEmail"));
  if (!email) return [];
  return getTaskTeams().filter(function (team) {
    return team.ownerEmail === email || team.memberEmails.indexOf(email) !== -1;
  });
}

function updateTaskModalTitle() {
  const title = $("modalTitle");
  const projectId = String($("taskTeam") && $("taskTeam").value || "");
  const team = getVisibleTeams().find(function (item) { return item.id === projectId; });
  if (title) title.textContent = team ? "Add task to " + team.name : "Add Task";
}

function populateTaskProjects(selectedTeamId, preserveAssignee) {
  const projectSelect = $("taskTeam");
  if (!projectSelect) return;

  const selectedId = String(selectedTeamId || "");
  projectSelect.textContent = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Choose a project";
  projectSelect.appendChild(placeholder);

  getVisibleTeams().forEach(function (team) {
    const option = document.createElement("option");
    option.value = team.id;
    option.textContent = team.name;
    projectSelect.appendChild(option);
  });
  projectSelect.value = selectedId;
  projectSelect.disabled = Boolean(taskFormTeamId && projectSelect.value);
  updateTaskModalTitle();
  populateTaskAssignees(preserveAssignee);
}

function populateTaskAssignees(preserveSelection) {
  const projectSelect = $("taskTeam");
  const assigneeSelect = $("taskAssignee");
  if (!projectSelect || !assigneeSelect) return;

  const previousEmail = preserveSelection ? normalizeEmail(assigneeSelect.value) : "";
  assigneeSelect.textContent = "";
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = projectSelect.value ? "Choose a member" : "Choose a project first";
  assigneeSelect.appendChild(placeholder);

  const projectId = String(projectSelect.value || "");
  const team = getVisibleTeams().find(function (item) { return item.id === projectId; });
  assigneeSelect.disabled = !team;
  if (!team) return;

  const users = getStoredList("users");
  const invitations = getStoredList("teamTaskBoard.invitations.v1");
  const usersByEmail = Object.create(null);
  users.forEach(function (user) {
    const email = normalizeEmail(user.email);
    if (email) usersByEmail[email] = user;
  });
  const candidates = [];
  const candidateByEmail = Object.create(null);

  function addMember(member, fallbackEmail, pending) {
    const email = normalizeEmail(member && member.email || fallbackEmail);
    if (!email) return;
    const savedUser = usersByEmail[email] || {};
    const existing = candidateByEmail[email];
    if (existing) {
      if (existing.pending && !pending) {
        existing.id = String(member && (member._id || member.id) || savedUser.id || existing.id);
        existing.name = String(member && member.name || savedUser.name || existing.name);
        existing.pending = false;
      }
      return;
    }

    const candidate = {
      id: String(member && (member._id || member.id) || savedUser.id || ""),
      name: String(member && member.name || savedUser.name || email),
      email: email,
      pending: Boolean(pending)
    };
    candidateByEmail[email] = candidate;
    candidates.push(candidate);
  }

  addMember(team.owner, team.ownerEmail);
  team.members.forEach(function (member) { addMember(member); });
  team.memberEmails.forEach(function (email) { addMember(usersByEmail[email], email); });

  invitations.forEach(function (invitation) {
    if (String(invitation.teamId || "") !== team.id || invitation.status !== "pending") return;
    const email = normalizeEmail(invitation.email);
    const user = usersByEmail[email] || {};
    if (!email) return;
    addMember(user, email, true);
  });

  candidates.forEach(function (member) {
    const option = document.createElement("option");
    option.value = member.email;
    option.textContent = member.pending
      ? member.email + " - pending"
      : member.name + " (" + member.email + ")";
    option.disabled = member.pending;
    option.dataset.name = member.name;
    option.dataset.email = member.email;
    if (member.id) option.dataset.userId = member.id;
    assigneeSelect.appendChild(option);
  });
  if (previousEmail && candidates.some(function (member) {
    return member.email === previousEmail && !member.pending;
  })) {
    assigneeSelect.value = previousEmail;
  }
}

let tasks = mergeTaskLists(load(SHARED_TASKS_KEY), load(TASKS_KEY));
let activity = load(ACTIVITY_KEY);
let reminded = load(REMINDERS_KEY);
let remindersEnabled = localStorage.getItem(REMINDER_SETTING_KEY) !== "false";

function load(key) {
  try { return JSON.parse(localStorage.getItem(key)) || []; } catch (e) { return []; }
}
function mergeTaskLists(primary, secondary) {
  const merged = [];
  const byId = Object.create(null);

  [primary, secondary].forEach(function (list) {
    if (!Array.isArray(list)) return;
    list.forEach(function (task) {
      if (!task || typeof task !== "object") return;
      if (task.id === undefined || task.id === null || task.id === "") {
        merged.push(task);
        return;
      }

      const key = String(task.id);
      if (byId[key] === undefined) {
        byId[key] = task;
        merged.push(task);
        return;
      }

      Object.keys(task).forEach(function (property) {
        if (byId[key][property] === undefined || byId[key][property] === "") {
          byId[key][property] = task[property];
        }
      });
    });
  });
  return merged;
}
function save() {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  localStorage.setItem(SHARED_TASKS_KEY, JSON.stringify(tasks));
  localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activity.slice(0, 20)));
  localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminded.slice(-200)));
}
save();

function readArrayForProfileUpdate(key) {
  const stored = localStorage.getItem(key);
  if (!stored) return [];
  const value = JSON.parse(stored);
  if (!Array.isArray(value)) {
    throw new TypeError("Expected a list in local storage: " + key);
  }
  return value;
}

function updateAccountProfile(nextName, nextPicture, updatePicture) {
  const email = normalizeEmail(getSessionValue("currentEmail"));
  const userId = String(getSessionValue("userId") || "");
  const oldName = currentUser;
  if (!email) throw new Error("The signed-in account email is unavailable.");
  if (!nextName) throw new Error("Enter a name to continue.");

  const writes = Object.create(null);
  const users = readArrayForProfileUpdate("users");
  let account = users.find(function (user) {
    return normalizeEmail(user.email) === email;
  });
  if (!account) {
    account = { id: userId, name: nextName, email: email };
    users.push(account);
  } else {
    account.name = nextName;
    account.email = email;
    if (userId && !account.id && !account._id) account.id = userId;
  }
  writes.users = JSON.stringify(users);

  function updateTaskNames(list) {
    let changed = false;
    list.forEach(function (task) {
      if (!task || typeof task !== "object") return;
      const assignedByEmail = normalizeEmail(task.assigneeEmail) === email ||
        normalizeEmail(task.assigneeId) === email;
      const assignedById = userId && String(task.assigneeId || "") === userId;
      if ((assignedByEmail || assignedById) && task.assignee !== nextName) {
        task.assignee = nextName;
        changed = true;
      }
    });
    return changed;
  }

  const taskKeys = [SHARED_TASKS_KEY, TASKS_KEY];
  Array.from(new Set(taskKeys)).forEach(function (key) {
    const list = readArrayForProfileUpdate(key);
    if (updateTaskNames(list)) writes[key] = JSON.stringify(list);
  });
  updateTaskNames(tasks);

  const activityKeys = [];
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key && key.indexOf("activity_") === 0) activityKeys.push(key);
  }
  if (activityKeys.indexOf(ACTIVITY_KEY) === -1) activityKeys.push(ACTIVITY_KEY);
  activityKeys.forEach(function (key) {
    const list = readArrayForProfileUpdate(key);
    let changed = false;
    list.forEach(function (item) {
      if (!item || normalizeEmail(item.actorEmail) !== email || typeof item.text !== "string") return;
      if (oldName && item.text.indexOf(oldName) === 0 &&
          (item.text.length === oldName.length || /\s/.test(item.text.charAt(oldName.length)))) {
        item.text = nextName + item.text.slice(oldName.length);
        changed = true;
      }
    });
    if (changed) writes[key] = JSON.stringify(list);
    if (key === ACTIVITY_KEY) activity = list;
  });

  const messagesKey = "teamTaskBoard.messages.v1";
  const messages = readArrayForProfileUpdate(messagesKey);
  let messagesChanged = false;
  messages.forEach(function (message) {
    if (message && normalizeEmail(message.senderEmail) === email && message.sender !== nextName) {
      message.sender = nextName;
      messagesChanged = true;
    }
  });
  if (messagesChanged) writes[messagesKey] = JSON.stringify(messages);

  Object.keys(writes).forEach(function (key) {
    localStorage.setItem(key, writes[key]);
  });
  if (updatePicture) {
    const avatarKey = "avatar:" + email;
    if (nextPicture) localStorage.setItem(avatarKey, nextPicture);
    else localStorage.removeItem(avatarKey);
  }

  currentUser = nextName;
  sessionStorage.setItem("currentUser", nextName);
  $("userName").textContent = nextName;
  updateSidebarAvatar();
  window.dispatchEvent(new CustomEvent("team-task-board:profile-change", {
    detail: { email: email, name: nextName }
  }));
  if (updatePicture) {
    window.dispatchEvent(new CustomEvent("team-task-board:avatar-change", {
      detail: { email: email }
    }));
  }
}

function getVisibleTasks() {
  const email = normalizeEmail(getSessionValue("currentEmail"));
  if (!email) return [];

  const teamsById = Object.create(null);
  getVisibleTeams().forEach(function (team) {
    teamsById[team.id] = team;
  });
  return tasks.filter(function (task) {
    const team = teamsById[String(task.teamId || "")];
    if (!team) return false;
    if (team.ownerEmail === email) return true;
    return isAssignedToCurrentUser(task);
  });
}

function getTeamTasks(teamId) {
  const normalizedTeamId = String(teamId || "");
  if (!normalizedTeamId || !getVisibleTeams().some(function (team) {
    return team.id === normalizedTeamId;
  })) return [];
  return tasks.filter(function (task) {
    return String(task.teamId || "") === normalizedTeamId;
  });
}

// ---------- Date helpers ----------
function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function parseDate(str) { const p = str.split("-"); return new Date(+p[0], +p[1] - 1, +p[2]); }
function toInput(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function fmtDate(d) { return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
function fmtTime(value) {
  const parts = (value || "23:59").split(":");
  const date = new Date();
  date.setHours(+parts[0], +parts[1], 0, 0);
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}
function dueTime(task) { return /^\d{2}:\d{2}$/.test(task.dueTime || "") ? task.dueTime : "23:59"; }
function deadlineDate(task) {
  const parts = task.due.split("-");
  const time = dueTime(task).split(":");
  return new Date(+parts[0], +parts[1] - 1, +parts[2], +time[0], +time[1]);
}
function reminderKey(task) { return [task.id, task.due, dueTime(task)].join("|"); }
function weekNumber(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - yearStart) / DAY + 1) / 7);
}
function weekStart(d) {
  const x = startOfDay(d);
  const day = x.getDay() || 7;
  return new Date(x.getFullYear(), x.getMonth(), x.getDate() - day + 1);
}
function timeAgo(ts) {
  const m = Math.floor((Date.now() - ts) / 60000);
  if (m < 1) return "Just now";
  if (m < 60) return m + " minute" + (m > 1 ? "s" : "") + " ago";
  const h = Math.floor(m / 60);
  if (h < 24) return h + " hour" + (h > 1 ? "s" : "") + " ago";
  const d = Math.floor(h / 24);
  return d + " day" + (d > 1 ? "s" : "") + " ago";
}

function isOverdue(t) { return t.status !== "done" && deadlineDate(t) < new Date(); }

// ---------- Safe DOM helper ----------
function el(tag, className, text) {
  const node = tag === "svg"
    ? document.createElementNS("http://www.w3.org/2000/svg", tag)
    : document.createElement(tag);
  if (className) node.setAttribute("class", className);
  if (text !== undefined) node.textContent = text;
  return node;
}
function emptyItem(text) { return el("li", "empty", text); }

function addActivity(text, teamId) {
  activity.unshift({
    text: text,
    time: Date.now(),
    teamId: teamId ? String(teamId) : "",
    actorEmail: normalizeEmail(getSessionValue("currentEmail"))
  });
  activity = activity.slice(0, 20);
}

function getVisibleActivity() {
  const email = normalizeEmail(getSessionValue("currentEmail"));
  const visibleTeamIds = Object.create(null);
  getVisibleTeams().forEach(function (team) { visibleTeamIds[team.id] = true; });
  return activity.filter(function (item) {
    if (!item || typeof item !== "object") return false;
    const teamId = String(item.teamId || "");
    return teamId ? Boolean(visibleTeamIds[teamId]) :
      Boolean(email && normalizeEmail(item.actorEmail) === email);
  });
}

// ---------- Render ----------
function render() {
  if (!isDashboardPage) return;
  const today = startOfDay(new Date());
  const visibleTasks = getVisibleTasks();
  const total = visibleTasks.length;
  const done = visibleTasks.filter(function (t) { return t.status === "done"; }).length;
  const overdue = visibleTasks.filter(function (t) { return isOverdue(t, today); });
  const inProg = visibleTasks.filter(function (t) { return (t.status === "progress" || t.status === "review") && !isOverdue(t, today); });
  const weekEnd = new Date(weekStart(today).getTime() + 7 * DAY);
  const dueThisWeek = inProg.filter(function (t) { return parseDate(t.due) < weekEnd; }).length;
  const pct = total ? Math.round(done / total * 100) : 0;
  const members = new Set(visibleTasks.map(function (t) { return t.assignee; }).filter(Boolean)).size;

  $("todayText").textContent = fmtDate(today) + " · Week " + weekNumber(today);

  $("statTotal").textContent = total;
  $("statTotalSub").textContent = total ? "Across " + Math.max(members, 1) + " team member" + (members > 1 ? "s" : "") : "No tasks yet";
  $("statDone").textContent = done;
  $("statDoneSub").textContent = pct + "% of project finished";
  $("statProg").textContent = inProg.length;
  $("statProgSub").textContent = dueThisWeek + " due this week";
  $("statOver").textContent = overdue.length;
  $("statOverSub").textContent = overdue.length ? "Needs immediate action" : "Nothing overdue";

  // Progress bar
  $("progressPill").textContent = pct + "% Complete";
  const seg = $("segBar").children;
  seg[0].style.width = total ? done / total * 100 + "%" : "0";
  seg[1].style.width = total ? inProg.length / total * 100 + "%" : "0";
  seg[2].style.width = total ? overdue.length / total * 100 + "%" : "0";
  $("lgDone").textContent = done;
  $("lgProg").textContent = inProg.length;
  $("lgOver").textContent = overdue.length;

  renderChart(today);
  renderDeadlines(today);
  renderOverdue(overdue, today);
  checkDeadlineReminders();
  renderActivity();
  renderTaskRows(today);
}

function renderChart(today) {
  const chart = $("chart");
  chart.textContent = "";
  const thisWeek = weekStart(today);
  const weeks = [];
  for (let i = 4; i >= 0; i--) {
    const start = new Date(thisWeek.getTime() - i * 7 * DAY);
    const end = new Date(start.getTime() + 7 * DAY);
    const inWeek = getVisibleTasks().filter(function (t) { const d = parseDate(t.due); return d >= start && d < end; });
    weeks.push({
      label: "Wk " + weekNumber(start),
      total: inWeek.length,
      done: inWeek.filter(function (t) { return t.status === "done"; }).length
    });
  }
  $("progressRange").textContent = "Weekly task completion, Weeks " + weeks[0].label.slice(3) + "–" + weeks[4].label.slice(3);

  const max = Math.max.apply(null, weeks.map(function (w) { return w.total; }).concat(1));
  weeks.forEach(function (w) {
    const col = el("div", "bar-col");
    const area = el("div", "bar-area");
    const bar = el("div", "bar");
    bar.style.height = w.total ? Math.max(w.total / max * 90, 8) + "%" : "4px";
    const fill = el("div", "fill");
    fill.style.height = w.total ? w.done / w.total * 100 + "%" : "0";
    bar.appendChild(fill);
    bar.title = w.done + " of " + w.total + " completed";
    area.appendChild(bar);
    col.appendChild(area);
    col.appendChild(el("span", "bar-label", w.label));
    chart.appendChild(col);
  });
}

function renderDeadlines(today) {
  const list = $("deadlineList");
  list.textContent = "";
  const upcoming = getVisibleTasks()
    .filter(function (t) { return t.status !== "done" && parseDate(t.due) >= today; })
    .sort(function (a, b) { return a.due.localeCompare(b.due); })
    .slice(0, 4);
  if (!upcoming.length) { list.appendChild(emptyItem("No upcoming deadlines")); return; }
  upcoming.forEach(function (t) {
    const li = el("li", "deadline-item");
    const left = el("div");
    left.appendChild(el("strong", "", t.title));
    left.appendChild(el("small", "", "Due: " + fmtDate(parseDate(t.due)) + " at " + fmtTime(dueTime(t))));
    li.appendChild(left);
    li.appendChild(el("span", "tag " + t.priority, t.priority));
    list.appendChild(li);
  });
}

function renderOverdue(overdue, today) {
  const list = $("overdueList");
  list.textContent = "";
  $("overdueCount").textContent = overdue.length ? overdue.length + " task" + (overdue.length > 1 ? "s" : "") + " missed their deadline" : "";
  if (!overdue.length) { list.appendChild(emptyItem("No overdue tasks. Great job!")); return; }
  overdue
    .sort(function (a, b) { return a.due.localeCompare(b.due); })
    .slice(0, 5)
    .forEach(function (t) {
      const days = Math.round((today - parseDate(t.due)) / DAY);
      const li = el("li", "overdue-item");
      const left = el("div");
      left.appendChild(el("strong", "", t.title));
      const small = el("small");
      small.appendChild(document.createTextNode((t.assignee || "Unassigned") + " · "));
      small.appendChild(el("span", "late", days + " day" + (days > 1 ? "s" : "") + " overdue"));
      left.appendChild(small);
      const btn = el("button", "remind", "Send Reminder");
      btn.type = "button";
      btn.addEventListener("click", function () {
        addActivity("Reminder sent to " + (t.assignee || "the team") + " for " + t.title, t.teamId);
        save();
        toast("Reminder sent for “" + t.title + "”");
        renderActivity();
      });
      li.appendChild(left);
      li.appendChild(btn);
      list.appendChild(li);
    });
}

function renderActivity() {
  const list = $("activityList");
  list.textContent = "";
  const visibleActivity = getVisibleActivity();
  if (!visibleActivity.length) { list.appendChild(emptyItem("No activity yet. Add your first task!")); return; }
  visibleActivity.slice(0, 5).forEach(function (a) {
    const li = el("li", "act-item");
    li.appendChild(el("b", "", a.text));
    li.appendChild(el("small", "", timeAgo(a.time)));
    list.appendChild(li);
  });
}

function renderTaskRows(today) {
  const list = $("taskRows");
  list.textContent = "";
  const visibleTasks = getVisibleTasks();
  if (!visibleTasks.length) { list.appendChild(emptyItem("No tasks yet.")); return; }
  visibleTasks.slice().reverse().forEach(function (t) {
    const li = el("li", "task-row");
    const info = el("div", "info");
    info.appendChild(el("strong", "", t.title));
    info.appendChild(el("small", "", (t.assignee || "Unassigned") + " · Due " + fmtDate(parseDate(t.due)) + " at " + fmtTime(dueTime(t)) + (isOverdue(t, today) ? " · Overdue" : "")));

    const select = el("select");
    [["todo", "To Do"], ["progress", "In Progress"], ["review", "Review"], ["done", "Done"]].forEach(function (o) {
      const opt = el("option", "", o[1]);
      opt.value = o[0];
      opt.selected = t.status === o[0];
      select.appendChild(opt);
    });
    select.addEventListener("change", function () {
      t.status = select.value;
      if (t.status === "done") addActivity(currentUser + " completed " + t.title, t.teamId);
      else addActivity(currentUser + " moved " + t.title + " to " + select.options[select.selectedIndex].text, t.teamId);
      save(); refreshVisiblePage();
    });

    const del = el("button", "del", "Delete");
    del.type = "button";
    del.addEventListener("click", function () {
      tasks = tasks.filter(function (x) { return x.id !== t.id; });
      addActivity(currentUser + " deleted " + t.title, t.teamId);
      save(); refreshVisiblePage();
    });

    li.appendChild(info);
    li.appendChild(select);
    li.appendChild(del);
    list.appendChild(li);
  });
}

// ---------- Modal ----------
const modal = $("modal");
let taskFormSubmitted = false;

function setTaskFieldError(controlId, errorId, message, isValid) {
  const showError = taskFormSubmitted && !isValid;
  const control = $(controlId);
  const error = $(errorId);
  control.classList.toggle("task-form-invalid", showError);
  error.textContent = showError ? message : "";
  return isValid;
}

function updateTaskFormErrors() {
  const titleIsValid = Boolean($("taskTitle").value.trim());
  const dueIsValid = Boolean($("taskDue").value);
  const teamId = $("taskTeam").value;
  const teamIsValid = getVisibleTeams().some(function (item) {
    return item.id === String(teamId);
  });

  const assigneeSelect = $("taskAssignee");
  const selectedAssignee = assigneeSelect.options[assigneeSelect.selectedIndex];
  const assigneeIsValid =
    Boolean(normalizeEmail(assigneeSelect.value)) &&
    Boolean(selectedAssignee) &&
    !selectedAssignee.disabled &&
    Boolean(selectedAssignee.dataset.userId);

  setTaskFieldError("taskTitle", "taskTitleError", "Please enter a task title.", titleIsValid);
  setTaskFieldError("taskTeam", "taskTeamError", "Choose a project you belong to.", teamIsValid);
  setTaskFieldError("taskAssignee", "taskAssigneeError", "Please choose a team member.", assigneeIsValid);
  setTaskFieldError("taskDue", "taskDueError", "Please choose a due date.", dueIsValid);

  return titleIsValid && teamIsValid && assigneeIsValid && dueIsValid;
}

function resetTaskFormErrors() {
  taskFormSubmitted = false;
  ["taskTitle", "taskTeam", "taskAssignee", "taskDue"].forEach(function (controlId) {
    $(controlId).classList.remove("task-form-invalid");
  });
  ["taskTitleError", "taskTeamError", "taskAssigneeError", "taskDueError"].forEach(function (errorId) {
    $(errorId).textContent = "";
  });
}

function addTeamSelector() {
  const form = $("taskForm");
  if (!form || $("taskTeam")) return;

  const group = el("div", "form-group");
  const label = el("label", "", "Project");
  label.htmlFor = "taskTeam";

  const select = el("select");
  select.id = "taskTeam";
  select.required = true;

  select.appendChild(el("option", "", "Choose a project"));
  select.options[0].value = "";

  group.appendChild(label);
  group.appendChild(select);

  const submitButton = form.querySelector('[type="submit"]');
  form.insertBefore(group, submitButton);
}
function openModal(dueDate) {
  modal.classList.remove("hidden");
  $("taskDue").value = dueDate ? (typeof dueDate === "string" ? dueDate : toInput(dueDate)) : toInput(new Date());
  $("taskDueTime").value = "23:59";
  $("taskTitle").focus();
}
function openTaskForm(teamId) {
  resetTaskFormErrors();
  taskFormTeamId = teamId ? String(teamId) : "";
  const teamSelect = $("taskTeam");
  const assigneeSelect = $("taskAssignee");
  if (teamSelect) populateTaskProjects(taskFormTeamId, false);
  if (assigneeSelect) assigneeSelect.value = "";
  openModal();
  updateTaskModalTitle();
  loadAvailableTeams();
}
function closeModal() { modal.classList.add("hidden"); }

if ($("taskTeam")) $("taskTeam").addEventListener("change", function () {
  if (!taskFormTeamId) updateTaskModalTitle();
  populateTaskAssignees(false);
});
$("taskForm").addEventListener("input", function () {
  if (taskFormSubmitted) updateTaskFormErrors();
});
$("taskForm").addEventListener("change", function () {
  if (taskFormSubmitted) updateTaskFormErrors();
});
if ($("manageBtn")) $("manageBtn").addEventListener("click", function () { openTaskForm(); });
if ($("closeModal")) $("closeModal").addEventListener("click", closeModal);
modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });

$("taskForm").addEventListener("submit", async function (event) {
  event.preventDefault();

  const title = $("taskTitle").value.trim();
  const due = $("taskDue").value;
  const dueTime = $("taskDueTime").value || "23:59";
  const teamId = $("taskTeam").value;

  const team = getVisibleTeams().find(function (item) {
    return item.id === String(teamId);
  });

  const assigneeSelect = $("taskAssignee");
  const selectedAssignee =
    assigneeSelect.options[assigneeSelect.selectedIndex];

  const assigneeEmail = normalizeEmail(assigneeSelect.value);
  const assigneeName = selectedAssignee?.dataset.name || "";
  const assigneeId = selectedAssignee?.dataset.userId || "";

  const priority = $("taskPriority").value;
  const selectedStatus = $("taskStatus").value;

  taskFormSubmitted = true;

  if (!updateTaskFormErrors()) return;

  try {
    const result = await apiRequest("/tasks", {
      method: "POST",
      body: JSON.stringify({
        title: title,
        description: "",
        status: selectedStatus === "done"
          ? "Done"
          : selectedStatus === "progress" || selectedStatus === "review"
            ? "In Progress"
            : "Todo",
        priority: priority,
        assignee: assigneeId,
        dueDate: due,
        team: teamId
      })
    });

    const savedTask = result.task;

    if (!savedTask || !savedTask._id) {
      throw new Error("The server did not return the saved task.");
    }

    tasks.push({
      id: savedTask._id,
      title: savedTask.title,
      teamId: String(savedTask.team?._id || savedTask.team),
      assignee: savedTask.assignee?.name || assigneeName,
      assigneeId: savedTask.assignee?._id || assigneeId,
      assigneeEmail: savedTask.assignee?.email || assigneeEmail,
      due: due,
      dueTime: dueTime,
      priority: savedTask.priority,
      status: savedTask.status === "Done"
        ? "done"
        : savedTask.status === "In Progress"
          ? "progress"
          : "todo"
    });

    addActivity(currentUser + " added " + title, teamId);
    save();

    $("taskForm").reset();
    taskFormTeamId = "";
    populateTaskProjects("", false);
    $("taskPriority").value = "Medium";
    $("taskDue").value = toInput(new Date());
    $("taskDueTime").value = "23:59";

    closeModal();
    refreshVisiblePage();
    toast("Task saved to MongoDB!");

  } catch (error) {
    console.error("Could not save task:", error);
    toast("Could not save task: " + error.message);
  }
});


// ---------- Toast ----------
let toastTimer;
function toast(text) {
  const t = $("toast");
  t.textContent = text;
  t.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.add("hidden"); }, 2200);
}

// ---------- Sidebar / user ----------
$("userName").textContent = currentUser || "User";

function updateSidebarAvatar() {
  const avatar = $("userAvatar");
  const email = normalizeEmail(getSessionValue("currentEmail"));
  const key = email ? "avatar:" + email : "";
  const legacyKey = "avatar:" + String(currentUser || "").trim();
  let picture = key ? localStorage.getItem(key) : "";
  if (!picture && key && localStorage.getItem(legacyKey)) {
    picture = localStorage.getItem(legacyKey);
    localStorage.setItem(key, picture);
    localStorage.removeItem(legacyKey);
  }
  avatar.textContent = picture ? "" : (currentUser || "?").trim().charAt(0).toUpperCase();
  avatar.style.backgroundImage = picture ? "url(" + picture + ")" : "";
  avatar.style.backgroundSize = "cover";
  avatar.style.backgroundPosition = "center";
  avatar.style.color = picture ? "transparent" : "";
}

updateSidebarAvatar();
window.addEventListener("storage", function (event) {
  if (event.key && event.key.indexOf("avatar:") === 0) updateSidebarAvatar();
});
window.addEventListener("team-task-board:avatar-change", function (event) {
  if (!event.detail || normalizeEmail(event.detail.email) === normalizeEmail(getSessionValue("currentEmail"))) {
    updateSidebarAvatar();
  }
});

const profileModal = el("div", "modal profile-editor-modal hidden");
profileModal.id = "profileEditorModal";
profileModal.setAttribute("role", "dialog");
profileModal.setAttribute("aria-modal", "true");
profileModal.setAttribute("aria-labelledby", "profileEditorTitle");
const profileBox = el("div", "modal-box profile-editor-box");
const profileHead = el("div", "modal-head");
profileHead.appendChild(el("h2", "", "Edit Profile"));
profileHead.lastChild.id = "profileEditorTitle";
const closeProfileButton = el("button", "icon-btn", "×");
closeProfileButton.type = "button";
closeProfileButton.setAttribute("aria-label", "Close");
profileHead.appendChild(closeProfileButton);
profileBox.appendChild(profileHead);

const profileForm = el("form", "profile-editor-form");
const profilePictureRow = el("div", "profile-picture-row");
const profilePreview = el("div", "profile-avatar-preview");
profilePreview.setAttribute("aria-hidden", "true");
const profilePictureActions = el("div", "profile-picture-actions");
const pictureInput = el("input");
pictureInput.type = "file";
pictureInput.accept = "image/*";
pictureInput.hidden = true;
pictureInput.id = "profilePictureInput";
const uploadPictureButton = el("button", "profile-secondary-button", "Upload picture");
uploadPictureButton.type = "button";
const removePictureButton = el("button", "profile-secondary-button", "Remove picture");
removePictureButton.type = "button";
profilePictureActions.appendChild(uploadPictureButton);
profilePictureActions.appendChild(removePictureButton);
profilePictureActions.appendChild(pictureInput);
profilePictureRow.appendChild(profilePreview);
profilePictureRow.appendChild(profilePictureActions);
profileForm.appendChild(profilePictureRow);

function profileField(labelText, id, type) {
  const field = el("div", "profile-editor-field");
  const label = el("label", "", labelText);
  label.htmlFor = id;
  const input = el("input");
  input.id = id;
  input.type = type || "text";
  field.appendChild(label);
  field.appendChild(input);
  profileForm.appendChild(field);
  return input;
}

const profileNameInput = profileField("Name", "profileEditorName");
const profileEmailInput = profileField("Email", "profileEditorEmail", "email");
profileEmailInput.readOnly = true;
profileEmailInput.setAttribute("aria-readonly", "true");

const passwordSection = el("section", "profile-password-section");
passwordSection.appendChild(el("h3", "", "Change password"));
passwordSection.appendChild(el("p", "profile-password-note",
  "Password changes are unavailable in frontend-only mode. Your password is not stored on this device."));
function disabledPasswordField(labelText, id) {
  const field = el("div", "profile-editor-field");
  const label = el("label", "", labelText);
  label.htmlFor = id;
  const input = el("input");
  input.id = id;
  input.type = "password";
  input.disabled = true;
  input.autocomplete = "off";
  field.appendChild(label);
  field.appendChild(input);
  passwordSection.appendChild(field);
}
disabledPasswordField("Current password", "profileCurrentPassword");
disabledPasswordField("New password", "profileNewPassword");
disabledPasswordField("Confirm new password", "profileConfirmPassword");
profileForm.appendChild(passwordSection);

const profileMessage = el("p", "profile-editor-message");
profileMessage.setAttribute("role", "status");
profileForm.appendChild(profileMessage);
const profileActions = el("div", "profile-editor-actions");
const cancelProfileButton = el("button", "profile-secondary-button profile-editor-cancel", "Cancel");
cancelProfileButton.type = "button";
const saveProfileButton = el("button", "primary", "Save");
saveProfileButton.type = "submit";
profileActions.appendChild(cancelProfileButton);
profileActions.appendChild(saveProfileButton);
profileForm.appendChild(profileActions);
profileBox.appendChild(profileForm);
profileModal.appendChild(profileBox);
document.body.appendChild(profileModal);

let draftPicture = "";
function drawProfilePreview() {
  profilePreview.textContent = draftPicture ? "" :
    (profileNameInput.value.trim().charAt(0).toUpperCase() || "?");
  profilePreview.style.backgroundImage = draftPicture ? "url(" + draftPicture + ")" : "";
  profilePreview.classList.toggle("has-picture", Boolean(draftPicture));
}

function openProfileEditor() {
  const email = normalizeEmail(getSessionValue("currentEmail"));
  profileNameInput.value = currentUser || "";
  profileEmailInput.value = email;
  draftPicture = email ? localStorage.getItem("avatar:" + email) || "" : "";
  pictureInput.value = "";
  profileMessage.textContent = "";
  drawProfilePreview();
  profileModal.classList.remove("hidden");
  profileNameInput.focus();
}

function closeProfileEditor() {
  profileModal.classList.add("hidden");
  profileForm.reset();
  pictureInput.value = "";
  draftPicture = "";
}

const editProfileButton = $("editProfileBtn");
if (editProfileButton) editProfileButton.addEventListener("click", openProfileEditor);
closeProfileButton.addEventListener("click", closeProfileEditor);
cancelProfileButton.addEventListener("click", closeProfileEditor);
profileModal.addEventListener("click", function (event) {
  if (event.target === profileModal) closeProfileEditor();
});
document.addEventListener("keydown", function (event) {
  if (event.key === "Escape" && !profileModal.classList.contains("hidden")) {
    closeProfileEditor();
  }
});
profileNameInput.addEventListener("input", drawProfilePreview);
uploadPictureButton.addEventListener("click", function () { pictureInput.click(); });
removePictureButton.addEventListener("click", function () {
  draftPicture = "";
  drawProfilePreview();
});
pictureInput.addEventListener("change", function () {
  const file = pictureInput.files && pictureInput.files[0];
  if (!file) return;
  if (!file.type || file.type.indexOf("image/") !== 0) {
    profileMessage.textContent = "Choose an image file.";
    pictureInput.value = "";
    return;
  }

  const imageUrl = URL.createObjectURL(file);
  const image = new Image();
  image.onerror = function () {
    URL.revokeObjectURL(imageUrl);
    profileMessage.textContent = "The selected picture could not be loaded.";
    pictureInput.value = "";
  };
  image.onload = function () {
    try {
      const side = Math.min(image.width, image.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 200;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Picture processing is unavailable.");
      context.drawImage(image,
        (image.width - side) / 2, (image.height - side) / 2, side, side,
        0, 0, 200, 200);
      draftPicture = canvas.toDataURL("image/jpeg", 0.8);
      drawProfilePreview();
      profileMessage.textContent = "";
    } catch (error) {
      profileMessage.textContent = error.message || "The selected picture could not be processed.";
    } finally {
      URL.revokeObjectURL(imageUrl);
      pictureInput.value = "";
    }
  };
  image.src = imageUrl;
});
profileForm.addEventListener("submit", function (event) {
  event.preventDefault();
  const nextName = profileNameInput.value.trim();
  if (!nextName) {
    profileMessage.textContent = "Enter a name to continue.";
    profileNameInput.focus();
    return;
  }

  try {
    updateAccountProfile(nextName, draftPicture, true);
    closeProfileEditor();
    refreshVisiblePage();
    toast("Profile updated");
  } catch (error) {
    console.error("Could not update profile:", error);
    profileMessage.textContent = "Could not update profile: " + error.message;
  }
});

document.querySelectorAll(".nav-item").forEach(function (item) {
  item.addEventListener("click", closeMenu);
});

function closeMenu() {
  $("sidebar").classList.remove("open");
  $("backdrop").classList.remove("show");
}
const menuButton = $("menuBtn");
if (menuButton) {
  menuButton.addEventListener("click", function () {
    $("sidebar").classList.add("open");
    $("backdrop").classList.add("show");
  });
}
$("backdrop").addEventListener("click", closeMenu);

const reminderToggle = $("reminderToggle");
if (reminderToggle) {
  reminderToggle.checked = remindersEnabled;
  reminderToggle.addEventListener("change", function () {
    remindersEnabled = reminderToggle.checked;
    localStorage.setItem(REMINDER_SETTING_KEY, String(remindersEnabled));
    if (remindersEnabled) checkDeadlineReminders();
  });
}

const desktopAlertButton = $("desktopAlertBtn");
if (desktopAlertButton) {
  desktopAlertButton.addEventListener("click", function () {
    requestDesktopAlerts(desktopAlertButton);
  });
  if ("Notification" in window && Notification.permission === "granted") {
    desktopAlertButton.textContent = "Desktop alerts enabled";
  }
}

function requestDesktopAlerts(button) {
  if (!("Notification" in window)) {
    toast("Desktop notifications are not supported in this browser");
    return;
  }
  if (Notification.permission === "granted") {
    button.textContent = "Desktop alerts enabled";
    toast("Desktop alerts are already enabled");
    return;
  }
  Notification.requestPermission().then(function (permission) {
    if (permission === "granted") {
      button.textContent = "Desktop alerts enabled";
      checkDeadlineReminders();
    } else {
      toast("Desktop alerts were not enabled; in-app reminders still work");
    }
  }).catch(function () {
    toast("Could not enable desktop alerts; in-app reminders still work");
  });
}

function checkDeadlineReminders() {
  if (!remindersEnabled) return;
  const now = Date.now();
  getVisibleTasks().forEach(function (task) {
    if (task.status === "done" || !task.due) return;
    const deadline = deadlineDate(task).getTime();
    const remaining = deadline - now;
    const key = reminderKey(task);
    if (remaining <= 0 || remaining > DAY || reminded.indexOf(key) !== -1) return;

    reminded.push(key);
    const message = "Deadline reminder: “" + task.title + "” is due within 24 hours" +
      (task.assignee ? " (assigned to " + task.assignee + ")" : "") + ".";
    addActivity(message, task.teamId);
    save();
    toast("Reminder: “" + task.title + "” is due within 24 hours");
    if ("Notification" in window && Notification.permission === "granted") {
      new Notification("Deadline coming up", {
        body: task.title + " is due " + fmtDate(parseDate(task.due)) + " at " + fmtTime(dueTime(task)) + "."
      });
    }
  });
}

$("logoutBtn").addEventListener("click", function () {
  ["token", "currentUser", "currentEmail", "userId", "userRole"].forEach(function (key) {
    sessionStorage.removeItem(key);
    localStorage.removeItem(key);
  });
  window.location.href = "Login.html";
});

function refreshVisiblePage() {
  if (currentPage !== "members") {
    addTeamSelector();
    loadAvailableTeams();
  }

  if (isDashboardPage) render();
  else {
    renderPage(currentPage);
    renderTaskRows(startOfDay(new Date()));
  }
}

function pageHeader(title, description, teamId) {
  const header = el("header", "topbar page-topbar");
  const heading = el("h1", "page-title");
  const pageIcon = el("svg", "icon page-title-icon");
  const pageIconMarkup = {
    tasks: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
    members: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M16 4.5a3.5 3.5 0 010 7"/>',
    messages: '<path d="M4 5h16v11H9l-5 4z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    reports: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    settings: '<path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.07-.94l2.03-1.58-1.92-3.32-2.39.96c-.5-.38-1.05-.69-1.65-.94L14.78 3h-3.56l-.42 3.18c-.6.25-1.15.56-1.65.94l-2.39-.96-1.92 3.32 2.03 1.58c-.05.31-.09.64-.09.94s.02.63.07.94l-2.03 1.58 1.92 3.32 2.39-.96c.5.38 1.05.69 1.65.94l.42 3.18h3.56l.42-3.18c.6-.25 1.15-.56 1.65-.94l2.39.96 1.92-3.32-2.03-1.58Z"/><circle cx="13" cy="12" r="3"/>'
  };
  pageIcon.setAttribute("viewBox", "0 0 24 24");
  pageIcon.setAttribute("aria-hidden", "true");
  pageIcon.innerHTML = pageIconMarkup[currentPage];
  heading.appendChild(pageIcon);
  heading.appendChild(document.createTextNode(title));
  const menuButton = el("button", "menu-btn");
  menuButton.type = "button";
  menuButton.id = "menuBtn";
  menuButton.setAttribute("aria-label", "Open menu");
  menuButton.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  menuButton.addEventListener("click", function () {
    $("sidebar").classList.add("open");
    $("backdrop").classList.add("show");
  });
  const copy = el("div", "title");
  copy.appendChild(heading);
  copy.appendChild(el("p", "", description));
  const actions = el("div", "top-actions");
  if (currentPage === "dashboard" || currentPage === "tasks") {
    const addButton = el("button", "primary", "+ Add New Task");
    addButton.type = "button";
    addButton.addEventListener("click", function () { openTaskForm(teamId); });
    actions.appendChild(addButton);
  }
  header.appendChild(menuButton);
  header.appendChild(copy);
  header.appendChild(actions);
  return header;
}

function pagePanel(title, className) {
  const panel = el("section", "panel page-panel" + (className ? " " + className : ""));
  if (title) panel.appendChild(el("h2", "page-panel-title", title));
  return panel;
}

function renderPage(page) {
  currentPage = page;
  const root = $("pageMain");
  root.textContent = "";
  const renderer = pageRenderers[page];
  if (!renderer) throw new Error("No page renderer registered for " + page);
  renderer(root, window.TeamTaskBoard);
}

function getMembers() {
  const names = new Set(getVisibleTasks().map(function (task) { return task.assignee; }).filter(Boolean));
  if (currentUser) names.add(currentUser);
  return Array.from(names).sort(function (a, b) { return a.localeCompare(b); });
}

function isAssignedToCurrentUser(task) {
  const email = normalizeEmail(getSessionValue("currentEmail"));
  const userId = String(getSessionValue("userId") || "");
  if (email && (
    normalizeEmail(task.assigneeEmail) === email ||
    normalizeEmail(task.assigneeId) === email ||
    normalizeEmail(task.assignee) === email
  )) return true;
  if (userId && String(task.assigneeId || "") === userId) return true;
  return false;
}

function isProjectOwner(teamId) {
  const email = normalizeEmail(getSessionValue("currentEmail"));
  const team = getVisibleTeams().find(function (item) { return item.id === String(teamId); });
  return Boolean(email && team && team.ownerEmail === email);
}

function canUpdateTaskStatus(task) {
  return isAssignedToCurrentUser(task) || isProjectOwner(task.teamId);
}

window.TeamTaskBoard = {
  registerPage: function (page, renderer) {
    if (typeof renderer !== "function") throw new TypeError("Page renderer must be a function");
    pageRenderers[page] = renderer;
  },
  startPage: function (page) {
    if (isDashboardPage || page !== currentPage) return;
    refreshVisiblePage();
  },
  refreshPage: refreshVisiblePage,
  getTasks: getVisibleTasks,
  getTeamTasks: getTeamTasks,
  getTeams: function () {
    return getVisibleTeams().map(function (team) {
      return { id: team.id, name: team.name };
    });
  },
  getTeamDetails: function (teamId) {
    const team = getVisibleTeams().find(function (item) {
      return item.id === String(teamId || "");
    });
    if (!team) return null;
    return {
      id: team.id,
      name: team.name,
      description: team.description,
      code: team.code,
      ownerEmail: team.ownerEmail,
      memberEmails: team.memberEmails.slice()
    };
  },
  getTeamName: function (teamId) {
    if (!teamId) return "No project";
    const team = getVisibleTeams().find(function (item) { return item.id === String(teamId); });
    return team ? team.name : "No project";
  },
  getActivity: getVisibleActivity,
  getMembers: getMembers,
  isAssignedToCurrentUser: isAssignedToCurrentUser,
  isProjectOwner: isProjectOwner,
  canUpdateTaskStatus: canUpdateTaskStatus,
  isTeamVisible: function (teamId) {
    return getVisibleTeams().some(function (team) { return team.id === String(teamId); });
  },
  currentUser: function () { return currentUser; },
  setCurrentUser: function (name, email) {
    const currentEmail = normalizeEmail(getSessionValue("currentEmail"));
    if (email && normalizeEmail(email) !== currentEmail) {
      throw new Error("Email addresses cannot be changed here.");
    }
    updateAccountProfile(String(name || "").trim(), null, false);
  },
  currentEmail: function () { return getSessionValue("currentEmail"); },
  currentToken: function () { return getSessionValue("token"); },
  currentUserId: function () { return getSessionValue("userId"); },
  addActivity: addActivity,
  save: save,
  deleteTask: function (id) {
    const deletedTask = tasks.find(function (task) { return task.id === id; });
    tasks = tasks.filter(function (task) { return task.id !== id; });
    if (deletedTask) addActivity((currentUser || "User") + " deleted " + deletedTask.title, deletedTask.teamId);
    save();
    refreshVisiblePage();
  },
  remindersEnabled: function () { return remindersEnabled; },
  setRemindersEnabled: function (enabled) {
    remindersEnabled = Boolean(enabled);
    if ($("reminderToggle")) $("reminderToggle").checked = remindersEnabled;
    localStorage.setItem(REMINDER_SETTING_KEY, String(remindersEnabled));
    if (remindersEnabled) checkDeadlineReminders();
  },
  requestDesktopAlerts: requestDesktopAlerts,
  openTaskForm: openTaskForm,
  helpers: {
    el: el,
    pageHeader: pageHeader,
    pagePanel: pagePanel,
    fmtDate: fmtDate,
    parseDate: parseDate,
    fmtTime: fmtTime,
    dueTime: dueTime,
    isOverdue: isOverdue,
    toInput: toInput,
    timeAgo: timeAgo
  }
};

if (isDashboardPage) render();
window.setInterval(checkDeadlineReminders, 60000);
document.addEventListener("visibilitychange", function () {
  if (!document.hidden) checkDeadlineReminders();
});

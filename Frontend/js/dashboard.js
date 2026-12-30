const currentUser = localStorage.getItem("currentUser");

// Not logged in: go back to the login page
if (!currentUser) {
  window.location.href = "Login.html";
}

const userKey = localStorage.getItem("currentEmail") || currentUser || "guest";
const TASKS_KEY = "tasks_" + userKey;
const ACTIVITY_KEY = "activity_" + userKey;
const REMINDERS_KEY = "reminders_" + userKey;
const REMINDER_SETTING_KEY = "deadlineReminders_" + userKey;

const DAY = 86400000;
const $ = function (id) { return document.getElementById(id); };
let currentPage = document.body.dataset.page || "dashboard";
const isDashboardPage = currentPage === "dashboard";
const pageRenderers = Object.create(null);

let tasks = load(TASKS_KEY);
let activity = load(ACTIVITY_KEY);
let reminded = load(REMINDERS_KEY);
let remindersEnabled = localStorage.getItem(REMINDER_SETTING_KEY) !== "false";

function load(key) {
  try { return JSON.parse(localStorage.getItem(key)) || []; } catch (e) { return []; }
}
function save() {
  localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
  localStorage.setItem(ACTIVITY_KEY, JSON.stringify(activity.slice(0, 20)));
  localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminded.slice(-200)));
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

function addActivity(text) {
  activity.unshift({ text: text, time: Date.now() });
  activity = activity.slice(0, 20);
}

// ---------- Render ----------
function render() {
  if (!isDashboardPage) return;
  const today = startOfDay(new Date());
  const total = tasks.length;
  const done = tasks.filter(function (t) { return t.status === "done"; }).length;
  const overdue = tasks.filter(function (t) { return isOverdue(t, today); });
  const inProg = tasks.filter(function (t) { return (t.status === "progress" || t.status === "review") && !isOverdue(t, today); });
  const weekEnd = new Date(weekStart(today).getTime() + 7 * DAY);
  const dueThisWeek = inProg.filter(function (t) { return parseDate(t.due) < weekEnd; }).length;
  const pct = total ? Math.round(done / total * 100) : 0;
  const members = new Set(tasks.map(function (t) { return t.assignee; }).filter(Boolean)).size;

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
    const inWeek = tasks.filter(function (t) { const d = parseDate(t.due); return d >= start && d < end; });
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
  const upcoming = tasks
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
        addActivity("Reminder sent to " + (t.assignee || "the team") + " for " + t.title);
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
  if (!activity.length) { list.appendChild(emptyItem("No activity yet. Add your first task!")); return; }
  activity.slice(0, 5).forEach(function (a) {
    const li = el("li", "act-item");
    li.appendChild(el("b", "", a.text));
    li.appendChild(el("small", "", timeAgo(a.time)));
    list.appendChild(li);
  });
}

function renderTaskRows(today) {
  const list = $("taskRows");
  list.textContent = "";
  if (!tasks.length) { list.appendChild(emptyItem("No tasks yet.")); return; }
  tasks.slice().reverse().forEach(function (t) {
    const li = el("li", "task-row");
    const info = el("div", "info");
    info.appendChild(el("strong", "", t.title));
    info.appendChild(el("small", "", getTeamName(t.teamId) + " · " + (t.assignee || "Unassigned") + " · Due " + fmtDate(parseDate(t.due)) + " at " + fmtTime(dueTime(t)) + (isOverdue(t, today) ? " · Overdue" : "")));

    const select = el("select");
    [["todo", "To Do"], ["progress", "In Progress"], ["review", "Review"], ["done", "Done"]].forEach(function (o) {
      const opt = el("option", "", o[1]);
      opt.value = o[0];
      opt.selected = t.status === o[0];
      select.appendChild(opt);
    });
    select.addEventListener("change", function () {
      t.status = select.value;
      if (t.status === "done") addActivity(currentUser + " completed " + t.title);
      else addActivity(currentUser + " moved " + t.title + " to " + select.options[select.selectedIndex].text);
      save(); refreshVisiblePage();
    });

    const del = el("button", "del", "Delete");
    del.type = "button";
    del.addEventListener("click", function () {
      tasks = tasks.filter(function (x) { return x.id !== t.id; });
      addActivity(currentUser + " deleted " + t.title);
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
function openModal(dueDate) {
  const dueDateValue = typeof dueDate === "string" || dueDate instanceof Date ? dueDate : null;
  const projectSelect = $("taskTeam");
  const projectError = $("taskTeamError");
  const selectedTeamId = new URLSearchParams(window.location.search).get("team");
  const memberTeams = getTeams();
  projectSelect.textContent = "";
  const placeholder = el("option", "", memberTeams.length ? "Choose a project" : "No projects available");
  placeholder.value = "";
  projectSelect.appendChild(placeholder);
  memberTeams.forEach(function (team) {
    const option = el("option", "", team.name);
    option.value = team.id;
    projectSelect.appendChild(option);
  });
  projectSelect.disabled = Boolean(selectedTeamId);
  projectSelect.required = !selectedTeamId;
  projectSelect.value = selectedTeamId || "";
  projectError.textContent = "";
  modal.classList.remove("hidden");
  $("taskDue").value = dueDateValue ? (typeof dueDateValue === "string" ? dueDateValue : toInput(dueDateValue)) : toInput(new Date());
  $("taskDueTime").value = "23:59";
  $("taskTitle").focus();
}
function closeModal() { modal.classList.add("hidden"); }

if ($("manageBtn")) $("manageBtn").addEventListener("click", openModal);
if ($("closeModal")) $("closeModal").addEventListener("click", closeModal);
modal.addEventListener("click", function (e) { if (e.target === modal) closeModal(); });
document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeModal(); });

$("taskForm").addEventListener("submit", function (event) {
  event.preventDefault();
  const title = $("taskTitle").value.trim();
  const due = $("taskDue").value;
  const selectedTeamId = new URLSearchParams(window.location.search).get("team");
  const teamId = $("taskTeam").value;
  $("taskTitleError").textContent = title ? "" : "Please enter a task title.";
  $("taskDueError").textContent = due ? "" : "Please choose a due date.";
  $("taskTeamError").textContent = teamId && (!selectedTeamId || teamId === selectedTeamId)
    ? ""
    : "Choose a project before adding this task.";
  if (!title || !due || !teamId || (selectedTeamId && teamId !== selectedTeamId)) {
    if (!teamId || (selectedTeamId && teamId !== selectedTeamId)) $("taskTeam").focus();
    return;
  }

  tasks.push({
    id: Date.now(),
    title: title,
    assignee: $("taskAssignee").value.trim() || currentUser,
    teamId: teamId,
    due: due,
    dueTime: $("taskDueTime").value || "23:59",
    priority: $("taskPriority").value,
    status: $("taskStatus").value
  });
  addActivity(currentUser + " added " + title);
  save();
  $("taskForm").reset();
  $("taskPriority").value = "Medium";
  $("taskDue").value = toInput(new Date());
  $("taskDueTime").value = "23:59";
  closeModal();
  refreshVisiblePage();
  toast("Task added");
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
$("userAvatar").textContent = (currentUser || "?").trim().charAt(0).toUpperCase();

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
  tasks.forEach(function (task) {
    if (task.status === "done" || !task.due) return;
    const deadline = deadlineDate(task).getTime();
    const remaining = deadline - now;
    const key = reminderKey(task);
    if (remaining <= 0 || remaining > DAY || reminded.indexOf(key) !== -1) return;

    reminded.push(key);
    const message = "Deadline reminder: “" + task.title + "” is due within 24 hours" +
      (task.assignee ? " (assigned to " + task.assignee + ")" : "") + ".";
    addActivity(message);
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
  localStorage.removeItem("currentUser");
  localStorage.removeItem("currentEmail");
  window.location.href = "Login.html";
});

function refreshVisiblePage() {
  if (isDashboardPage) render();
  else {
    renderPage(currentPage);
    renderTaskRows(startOfDay(new Date()));
  }
}

function pageHeader(title, description) {
  const header = el("header", "topbar page-topbar");
  const heading = el("h1", "page-title");
  const pageIcon = el("svg", "icon page-title-icon");
  const pageIconMarkup = {
    tasks: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
    members: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M16 4.5a3.5 3.5 0 010 7"/>',
    messages: '<path d="M4 5h16v11H9l-5 4z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    reports: '<path d="M5 20V10M12 20V4M19 20v-7"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>'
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
    const addButton = el("button", "primary", currentPage === "tasks" ? "+ Add Task" : "+ Add New Task");
    addButton.type = "button";
    addButton.addEventListener("click", openModal);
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
  const names = new Set(tasks.map(function (task) { return task.assignee; }).filter(Boolean));
  if (currentUser) names.add(currentUser);
  return Array.from(names).sort(function (a, b) { return a.localeCompare(b); });
}

function getTeams() {
  const teams = JSON.parse(localStorage.getItem("teamTaskBoard.teams.v1") || "[]");
  if (!Array.isArray(teams)) throw new TypeError("Expected a list of teams in local storage.");
  const email = (localStorage.getItem("currentEmail") || "").trim().toLowerCase();
  return teams.filter(function (team) {
    return team && typeof team.id === "string" && typeof team.name === "string" &&
      Array.isArray(team.memberEmails) && team.memberEmails.indexOf(email) !== -1;
  });
}

function getTeamName(teamId) {
  if (!teamId) return "No project";
  const teams = JSON.parse(localStorage.getItem("teamTaskBoard.teams.v1") || "[]");
  if (!Array.isArray(teams)) throw new TypeError("Expected a list of teams in local storage.");
  const team = teams.find(function (item) { return item && item.id === teamId; });
  return team && team.name ? team.name : "No project";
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
  getTasks: function () { return tasks; },
  getTeams: getTeams,
  getTeamName: getTeamName,
  getActivity: function () { return activity; },
  getMembers: getMembers,
  currentUser: function () { return currentUser; },
  addActivity: addActivity,
  save: save,
  deleteTask: function (id) {
    const deletedTask = tasks.find(function (task) { return task.id === id; });
    tasks = tasks.filter(function (task) { return task.id !== id; });
    if (deletedTask) addActivity((currentUser || "User") + " deleted " + deletedTask.title);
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
  openTaskForm: openModal,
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

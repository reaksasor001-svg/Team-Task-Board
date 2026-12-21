(function () {
const routes = [
  ["dashboard", "dashboard.html", "Dashboard", '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'],
  ["tasks", "MyTasks.html", "My Tasks", '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>'],
  ["members", "TeamMembers.html", "Team Members", '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M16 4.5a3.5 3.5 0 010 7M18 14.5c2 .7 3.5 2.6 3.5 5.5"/>'],
  ["messages", "Messages.html", "Messages", '<path d="M4 5h16v11H9l-5 4z"/>'],
  ["calendar", "Calendar.html", "Calendar", '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'],
  ["reports", "Reports.html", "Reports", '<path d="M5 20V10M12 20V4M19 20v-7"/>'],
  ["settings", "Settings.html", "Settings", '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>']
];

function shellElement(tag, className, text) {
  const node = tag === "svg"
    ? document.createElementNS("http://www.w3.org/2000/svg", tag)
    : document.createElement(tag);
  if (className) node.setAttribute("class", className);
  if (text) node.textContent = text;
  return node;
}

const app = document.getElementById("appShell");
const sidebar = shellElement("aside", "sidebar");
sidebar.id = "sidebar";

const brand = shellElement("div", "side-brand");
const logo = shellElement("div", "logo small");
logo.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/></svg>';
const brandText = shellElement("div");
brandText.appendChild(shellElement("strong", "", "Team Task Board"));
brandText.appendChild(shellElement("span", "", "Task Board"));
brand.appendChild(logo);
brand.appendChild(brandText);
sidebar.appendChild(brand);

const nav = shellElement("nav", "nav");
routes.forEach(function (route) {
  const link = shellElement("a", "nav-item" + (document.body.dataset.page === route[0] ? " active" : ""), route[2]);
  link.href = route[1];
  link.dataset.page = route[0];
  const icon = shellElement("svg", "icon");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.innerHTML = route[3];
  link.prepend(icon);
  nav.appendChild(link);
});
sidebar.appendChild(nav);

const userCard = shellElement("div", "user-card");
userCard.appendChild(shellElement("div", "avatar", "?")).id = "userAvatar";
const userInfo = shellElement("div", "user-info");
userInfo.appendChild(shellElement("strong", "", "User")).id = "userName";
userInfo.appendChild(shellElement("span", "", "Team Member"));
userCard.appendChild(userInfo);
const logout = shellElement("button", "logout");
logout.type = "button";
logout.id = "logoutBtn";
logout.title = "Log out";
logout.setAttribute("aria-label", "Log out");
logout.innerHTML = '<svg class="icon" viewBox="0 0 24 24"><path d="M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h4M16 8l4 4-4 4M20 12H9"/></svg>';
userCard.appendChild(logout);
sidebar.appendChild(userCard);

const main = shellElement("main", "main");
main.id = "pageMain";
app.appendChild(sidebar);
app.appendChild(main);

const backdrop = shellElement("div", "backdrop");
backdrop.id = "backdrop";
document.body.appendChild(backdrop);

const modal = shellElement("div", "modal hidden");
modal.id = "modal";
modal.setAttribute("role", "dialog");
modal.setAttribute("aria-modal", "true");
modal.setAttribute("aria-labelledby", "modalTitle");
modal.innerHTML = '<div class="modal-box"><div class="modal-head"><h2 id="modalTitle">Manage Tasks</h2><button type="button" class="icon-btn" id="closeModal" aria-label="Close">×</button></div><form id="taskForm" novalidate><label for="taskTitle">Task title</label><input type="text" id="taskTitle" placeholder="e.g. Final Slide Deck Copy" maxlength="80"><small class="error" id="taskTitleError"></small><div class="two"><div><label for="taskAssignee">Assigned to</label><input type="text" id="taskAssignee" placeholder="Member name" maxlength="40"></div><div><label for="taskDue">Due date</label><input type="date" id="taskDue"><small class="error" id="taskDueError"></small></div><div><label for="taskDueTime">Due time</label><input type="time" id="taskDueTime" value="23:59"></div></div><div class="two"><div><label for="taskPriority">Priority</label><select id="taskPriority"><option value="High">High</option><option value="Medium" selected>Medium</option><option value="Low">Low</option></select></div><div><label for="taskStatus">Status</label><select id="taskStatus"><option value="todo">To Do</option><option value="progress">In Progress</option><option value="review">Review</option><option value="done">Done</option></select></div></div><button type="submit" class="primary full">Add Task</button></form><h3 class="sub">All tasks</h3><ul class="task-rows" id="taskRows"></ul></div>';
document.body.appendChild(modal);

const toast = shellElement("div", "toast hidden");
toast.id = "toast";
document.body.appendChild(toast);
})();

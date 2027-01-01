(function () {
  const routes = [
    ["dashboard", "dashboard.html", "Dashboard", '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'],
    ["tasks", "myTasks.html", "Task", '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>'],
    ["members", "teammembers.html", "Team Members", '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.5 6.5 6M16 4.5a3.5 3.5 0 010 7M18 14.5c2 .7 3.5 2.6 3.5 5.5"/>'],
    ["messages", "messages.html", "Messages", '<path d="M4 5h16v11H9l-5 4z"/>'],
    ["calendar", "calendar.html", "Calendar", '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'],
    ["reports", "reports.html", "Reports", '<path d="M5 20V10M12 20V4M19 20v-7"/>'],
    ["settings", "settings.html", "Settings", '<path d="M19.14 12.94c.04-.31.06-.63.06-.94s-.02-.63-.07-.94l2.03-1.58-1.92-3.32-2.39.96c-.5-.38-1.05-.69-1.65-.94L14.78 3h-3.56l-.42 3.18c-.6.25-1.15.56-1.65.94l-2.39-.96-1.92 3.32 2.03 1.58c-.05.31-.09.64-.09.94s.02.63.07.94l-2.03 1.58 1.92 3.32 2.39-.96c.5.38 1.05.69 1.65.94l.42 3.18h3.56l.42-3.18c.6-.25 1.15-.56 1.65-.94l2.39.96 1.92-3.32-2.03-1.58Z"/><circle cx="13" cy="12" r="3"/>']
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
  modal.innerHTML = '<div class="modal-box"><div class="modal-head"><h2 id="modalTitle">Add Task</h2><button type="button" class="icon-btn" id="closeModal" aria-label="Close">×</button></div><form id="taskForm" novalidate><label for="taskTitle">Task title</label><input type="text" id="taskTitle" placeholder="e.g. Final Slide Deck Copy" maxlength="80"><small class="error" id="taskTitleError"></small><div class="task-project-field"><label for="taskTeam">Project</label><select id="taskTeam" required><option value="">Choose a project</option></select><small class="error" id="taskTeamError"></small></div><div class="two"><div><label for="taskAssignee">Assigned to</label><select id="taskAssignee" required disabled><option value="">Choose a project first</option></select><small class="error" id="taskAssigneeError"></small></div><div><label for="taskDue">Due date</label><input type="date" id="taskDue"><small class="error" id="taskDueError"></small></div><div><label for="taskDueTime">Due time</label><input type="time" id="taskDueTime" value="23:59"></div></div><div class="two"><div><label for="taskPriority">Priority</label><select id="taskPriority"><option value="High">High</option><option value="Medium" selected>Medium</option><option value="Low">Low</option></select></div><div><label for="taskStatus">Status</label><select id="taskStatus"><option value="todo">To Do</option><option value="progress">In Progress</option><option value="review">Review</option><option value="done">Done</option></select></div></div><button type="submit" class="primary full">Add Task</button></form><h3 class="sub">My tasks</h3><ul class="task-rows" id="taskRows"></ul></div>';
  document.body.appendChild(modal);

  const toast = shellElement("div", "toast hidden");
  toast.id = "toast";
  document.body.appendChild(toast);
})();

// Profile picture: click the avatar to upload
(function () {
  const avatar = document.getElementById("userAvatar");
  const userName = document.getElementById("userName");

  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";

  avatar.style.cursor = "pointer";
  avatar.title = "Change profile picture";
  avatar.addEventListener("click", function () { input.click(); });

  function currentEmail() {
    return String(sessionStorage.getItem("currentEmail") || localStorage.getItem("currentEmail") || "")
      .trim()
      .toLowerCase();
  }

  function storageKey() {
    const email = currentEmail();
    return email ? "avatar:" + email : "";
  }

  function migrateLegacyAvatar() {
    const key = storageKey();
    const name = userName.textContent.trim();
    if (!key || !name || localStorage.getItem(key)) return;

    const legacyKey = "avatar:" + name;
    const image = localStorage.getItem(legacyKey);
    if (!image) return;
    localStorage.setItem(key, image);
    localStorage.removeItem(legacyKey);
  }

  function showAvatar() {
    migrateLegacyAvatar();
    const key = storageKey();
    const image = key ? localStorage.getItem(key) : "";
    avatar.style.backgroundImage = image ? "url(" + image + ")" : "";
    avatar.style.backgroundSize = "cover";
    avatar.style.backgroundPosition = "center";
    avatar.style.color = image ? "transparent" : ""; // hide the letter
  }

  input.addEventListener("change", function () {
    const file = input.files[0];
    if (!file) return;

    const img = new Image();
    img.onload = function () {
      // crop to a square and make it small
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 200;
      canvas.getContext("2d").drawImage(img,
        (img.width - side) / 2, (img.height - side) / 2, side, side,
        0, 0, 200, 200);

      const key = storageKey();
      if (!key) return;
      const email = currentEmail();
      localStorage.setItem(key, canvas.toDataURL("image/jpeg", 0.8));
      URL.revokeObjectURL(img.src);
      input.value = "";
      showAvatar();
      window.dispatchEvent(new CustomEvent("team-task-board:avatar-change", {
        detail: { email: email }
      }));
    };
    img.src = URL.createObjectURL(file);
  });

  // reload the picture when the user's name is filled in
  new MutationObserver(showAvatar).observe(userName, { childList: true });
  window.addEventListener("storage", function (event) {
    if (event.key === storageKey()) showAvatar();
  });
  showAvatar();
})();
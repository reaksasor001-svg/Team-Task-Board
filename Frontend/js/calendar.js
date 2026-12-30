(function () {
  const app = window.TeamTaskBoard;
  const el = app.helpers.el;
  let selectedDate = new Date();
  let calendarMonth = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);

  function weekNumber(date) {
    const thursday = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = thursday.getUTCDay() || 7;
    thursday.setUTCDate(thursday.getUTCDate() + 4 - day);
    const yearStart = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 1));
    return Math.ceil(((thursday - yearStart) / 86400000 + 1) / 7);
  }

  function renderCalendarPage(root) {
    root.textContent = "";
    const header = app.helpers.pageHeader(
      "Calendar",
      "Monthly task schedules, deadline reminders, and overdue alerts color-coded by status."
    );
    const legend = el("div", "calendar-legend");
    [
      ["completed", "Completed"],
      ["progress", "In Progress"],
      ["due", "Due Soon"],
      ["overdue", "Overdue"]
    ].forEach(function (item) {
      const label = el("span", "legend-item");
      label.appendChild(el("span", "legend-dot " + item[0]));
      label.appendChild(document.createTextNode(item[1]));
      legend.appendChild(label);
    });
    header.querySelector(".top-actions").appendChild(legend);
    root.appendChild(header);

    const layout = el("div", "calendar-layout");
    const panel = app.helpers.pagePanel("", "calendar-panel");
    const controls = el("div", "calendar-controls");
    const today = el("button", "calendar-today", "Today");
    today.type = "button";
    today.addEventListener("click", function () {
      const currentDate = new Date();
      selectedDate = currentDate;
      calendarMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
      app.refreshPage();
    });
    const previous = el("button", "calendar-nav", "‹");
    previous.type = "button";
    previous.setAttribute("aria-label", "Previous month");
    const next = el("button", "calendar-nav", "›");
    next.type = "button";
    next.setAttribute("aria-label", "Next month");
    const weekLabel = el("span", "calendar-week", "W" + weekNumber(selectedDate));
    weekLabel.setAttribute("aria-label", "Week " + weekNumber(selectedDate));
    const monthLabel = el("strong", "", calendarMonth.toLocaleDateString("en-US", { month: "short", year: "numeric" }));
    controls.appendChild(today);
    controls.appendChild(previous);
    controls.appendChild(next);
    controls.appendChild(weekLabel);
    controls.appendChild(monthLabel);
    panel.appendChild(controls);
    const grid = el("div", "calendar-grid");
    ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].forEach(function (day) {
      const dayElement = el("div", "calendar-day-name", day);

      if (day === "Sun") {
        dayElement.style.color = "#ef4444";
      }else{
        dayElement.style.color="white"
      }

      grid.appendChild(dayElement);
    });
    const firstDay = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
    const start = new Date(firstDay.getFullYear(), firstDay.getMonth(), 1 - firstDay.getDay());
    const todayKey = app.helpers.toInput(new Date());
    const selectedKey = app.helpers.toInput(selectedDate);
    for (let index = 0; index < 42; index++) {
      const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + index);
      const key = app.helpers.toInput(date);
      const cell = el("button", "calendar-cell" +
        (date.getMonth() === calendarMonth.getMonth() ? "" : " outside") +
        (key === todayKey ? " today" : "") +
        (key === selectedKey ? " selected" : ""));
      cell.type = "button";
      const dateNumber = el("span", "calendar-date", String(date.getDate()));

      if (date.getDay() === 0) {
        dateNumber.style.color = "#ef4444";
      }else{
        dateNumber.style.color ="blue"
      }

      cell.appendChild(dateNumber);

      cell.setAttribute("aria-label", "Select " + date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }));
      app.getTasks().filter(function (task) { return task.due === key; }).slice(0, 3).forEach(function (task) {
        const statusClass = task.status === "done" ? "complete" : app.helpers.isOverdue(task) ? "late" : "";
        cell.appendChild(el("span", "calendar-task " + statusClass, task.title));
      });
      cell.addEventListener("click", function () {
        selectedDate = date;
        if (date.getMonth() !== calendarMonth.getMonth() || date.getFullYear() !== calendarMonth.getFullYear()) {
          calendarMonth = new Date(date.getFullYear(), date.getMonth(), 1);
        }
        app.refreshPage();
      });
      grid.appendChild(cell);
    }
    panel.appendChild(grid);
    layout.appendChild(panel);

    const sidebar = el("aside", "calendar-sidebar");
    const tasks = app.getTasks();
    const overdue = tasks
      .filter(function (task) { return app.helpers.isOverdue(task); })
      .sort(function (a, b) { return a.due.localeCompare(b.due); });
    const upcoming = tasks
      .filter(function (task) { return task.status !== "done" && !app.helpers.isOverdue(task); })
      .sort(function (a, b) { return a.due.localeCompare(b.due); })
      .slice(0, 4);

    const overdueCard = el("section", "calendar-summary overdue-summary");
    const overdueHeading = el("div", "summary-heading");
    overdueHeading.appendChild(el("span", "summary-icon overdue-icon", "!"));
    overdueHeading.appendChild(el("h2", "", "Overdue Tasks (" + overdue.length + ")"));
    overdueCard.appendChild(overdueHeading);
    if (!overdue.length) {
      overdueCard.appendChild(el("p", "summary-empty", "No overdue tasks"));
    } else {
      overdue.slice(0, 5).forEach(function (task) {
        const item = el("button", "summary-task overdue-task");
        item.type = "button";
        item.appendChild(el("strong", "", task.title));
        item.appendChild(el("small", "", (task.assignee || "Unassigned") + " · " + app.helpers.fmtDate(app.helpers.parseDate(task.due))));
        item.appendChild(el("span", "warning-mark", "!"));
        overdueCard.appendChild(item);
      });
    }
    sidebar.appendChild(overdueCard);

    const reminderCard = el("section", "calendar-summary reminder-summary");
    const reminderHeading = el("div", "summary-heading");
    reminderHeading.appendChild(el("span", "summary-bell", "♧"));
    reminderHeading.appendChild(el("h2", "", "Deadline Reminders"));
    reminderCard.appendChild(reminderHeading);
    if (!upcoming.length) {
      reminderCard.appendChild(el("p", "summary-empty", "No upcoming deadlines"));
    } else {
      upcoming.forEach(function (task) {
        const due = app.helpers.parseDate(task.due);
        const todayStart = new Date();
        todayStart.setHours(0, 0, 0, 0);
        const days = Math.ceil((due - todayStart) / 86400000);
        const item = el("div", "summary-task reminder-task");
        item.appendChild(el("strong", "", task.title));
        item.appendChild(el("small", "", (task.assignee || "Unassigned") + " · " + app.helpers.fmtDate(due)));
        item.appendChild(el("span", "days-pill", days <= 0 ? "Today" : days + (days === 1 ? "d" : "d")));
        reminderCard.appendChild(item);
      });
    }
    sidebar.appendChild(reminderCard);
    layout.appendChild(sidebar);

    root.appendChild(layout);
    previous.addEventListener("click", function () {
      calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1);
      selectedDate = new Date(calendarMonth);
      app.refreshPage();
    });
    next.addEventListener("click", function () {
      calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1);
      selectedDate = new Date(calendarMonth);
      app.refreshPage();
    });
  }

  app.registerPage("calendar", renderCalendarPage);
  function initializeCalendarPage() { app.startPage("calendar"); }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeCalendarPage, { once: true });
  } else {
    initializeCalendarPage();
  }
})();

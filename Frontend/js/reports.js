(function () {
  const app = window.TeamTaskBoard;
  const el = app.helpers.el;

  function renderReportsPage(root) {
    const tasks = app.getTasks();
    root.appendChild(app.helpers.pageHeader("Reports", "A quick summary of task completion and team workload."));
    const done = tasks.filter(function (task) { return task.status === "done"; }).length;
    const overdue = tasks.filter(function (task) { return app.helpers.isOverdue(task); }).length;
    const pending = tasks.length - done - overdue;
    const cards = el("div", "report-stats");
    [["Total tasks", tasks.length], ["Completed", done], ["Pending", pending], ["Overdue", overdue]].forEach(function (item) {
      const card = el("article", "stat report-stat");
      card.appendChild(el("span", "stat-label", item[0]));
      card.appendChild(el("strong", "stat-num", String(item[1])));
      cards.appendChild(card);
    });
    root.appendChild(cards);
    const panel = app.helpers.pagePanel("Member Performance");
    const table = el("table", "data-table");
    const head = el("thead");
    const row = el("tr");
    ["Member", "Assigned", "Completed", "Overdue", "Completion"].forEach(function (label) { row.appendChild(el("th", "", label)); });
    head.appendChild(row);
    table.appendChild(head);
    const body = el("tbody");
    app.getMembers().forEach(function (name) {
      const assigned = tasks.filter(function (task) { return task.assignee === name; });
      const completeCount = assigned.filter(function (task) { return task.status === "done"; }).length;
      const lateCount = assigned.filter(function (task) { return app.helpers.isOverdue(task); }).length;
      const tr = el("tr");
      [name, String(assigned.length), String(completeCount), String(lateCount), (assigned.length ? Math.round(completeCount / assigned.length * 100) : 0) + "%"].forEach(function (value) {
        tr.appendChild(el("td", "", value));
      });
      body.appendChild(tr);
    });
    table.appendChild(body);
    panel.appendChild(table);
    root.appendChild(panel);
  }

  app.registerPage("reports", renderReportsPage);
  function initializeReportsPage() { app.startPage("reports"); }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeReportsPage, { once: true });
  } else {
    initializeReportsPage();
  }
})();

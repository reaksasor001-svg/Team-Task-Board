# Team-Task-Board

## Running the demo

Open `Frontend/index.html` in a browser to sign in or create an account. New
accounts go directly to the dashboard. The dashboard and each feature have
their own page:

- `Frontend/dashboard.html`
- `Frontend/MyTasks.html`
- `Frontend/TeamMembers.html`
- `Frontend/Messages.html`
- `Frontend/Calendar.html`
- `Frontend/Reports.html`
- `Frontend/Settings.html`

Each page has its own JavaScript entry file in `Frontend/js/` and stylesheet in
`Frontend/css/`. Shared task storage and common interactions live in
`dashboard.js`.

Use the Calendar page's Previous/Next buttons to change months, select a day to
see its tasks, or add a task directly for that date.

Tasks and activity/reminders are stored per signed-in account in local storage.
Team workspaces, invitations, and team chats are shared between accounts in the
same browser. Invitations are not emailed; the invitee must use the same browser
to accept them. Nothing syncs across browsers or devices. Deadline reminders
are recorded in the Messages page when a task is due within 24 hours;
one of the app pages must remain open for automatic checks to run. Desktop alerts are
optional and require browser permission. This front-end demo does not deliver
messages to other users or sync data between browsers.
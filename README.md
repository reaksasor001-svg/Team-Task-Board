# Team Task Board

A team task board with a browser-based front-end demo and a separate Node.js API.

## Run the front-end demo

Open `Frontend/index.html` in a browser, create an account, and sign in. The
dashboard and features are available on their own pages:

- `Frontend/dashboard.html`
- `Frontend/myTasks.html`
- `Frontend/teammembers.html`
- `Frontend/messages.html`
- `Frontend/calendar.html`
- `Frontend/reports.html`
- `Frontend/settings.html`

Each page has its own JavaScript entry file in `Frontend/js/` and stylesheet in
`Frontend/css/`. Shared task storage and common interactions live in
`Frontend/js/dashboard.js`.

The demo stores tasks, activity, and reminders per signed-in account in browser
local storage. Team workspaces, invitations, and team chats are shared between
accounts in the same browser. Invitations are not emailed; invitees must use
the same browser to accept them. Data does not sync across browsers or devices.
Deadline reminders are recorded on the Messages page when a task is due within
24 hours; an app page must remain open for automatic checks. Desktop alerts are
optional and require browser permission. The front-end demo does not deliver
messages to other users or sync data between browsers.

## Run the backend API

The API is a separate Express server backed by MongoDB. From the repository
root, install dependencies and start it:

```bash
cd backend
npm install
```

Create `backend/.env` with your MongoDB connection string:

```text
PORT=5000
MONGO_URI=your_mongodb_connection_string
```

Then run:

```bash
npm run dev
```

The API listens on `http://localhost:5000` by default. Its root endpoint
(`GET /`) returns a message indicating that the API is running. The front-end
demo uses browser storage and does not sync its data with this API.

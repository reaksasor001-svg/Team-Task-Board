# Team Task Board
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
## Overview
A web app where a team can create tasks, assign them to members and track them from **To Do** to **Done**. This is our JavaScript team project at Passerelles Numériques Cambodia (WEP Generation 2027).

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
## Features
- Four columns: To Do, In Progress, Review, Done
- Add, edit and delete tasks
- Drag tasks between columns
- Assign tasks to team members and set a priority and due date
- Search tasks and filter by member
- Progress bar showing how many tasks are done
- Works on phones and computers

## Technologies

| Part | Technology |
|---|---|
| Front-end | HTML, CSS, JavaScript (DOM, events, fetch, async/await) |
| Back-end API | Node.js with Express |
| Database | MongoDB |
| API testing | Postman |
| Teamwork | Git and GitHub |
| Hosting | AWS |

## Team

| Member | Role | Responsibilities |
|---|---|---|
| Soyan | Back-end developer | Server, database and API routes |
| Koemsour | Front-end developer | Pages, task board and connection to the API |
| Reaksa | Team lead / tester / DevOps | Task management, testing, deployment and documentation |

## Project structure

```
Team-Task-Board/
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── app.js
├── backend/
│   ├── server.js
│   ├── package.json
│   └── .env.example
├── .gitignore
└── README.md
```

## How to run

1. Clone the project
   ```bash
   git clone https://github.com/reaksasor001-svg/Team-Task-Board.git
   cd Team-Task-Board
   ```
2. Set up the back-end
   ```bash
   cd backend
   npm install
   ```
3. Create a file named `.env` in the `backend` folder, using `.env.example` as a guide
   ```
   PORT=3000
   MONGODB_URI=your_mongodb_connection_string
   ```
4. Start the server
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000` in your browser.

## API routes

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/tasks` | Get all tasks |
| POST | `/api/tasks` | Create a task |
| PUT | `/api/tasks/:id` | Update a task |
| DELETE | `/api/tasks/:id` | Delete a task |

A task has: `title`, `description`, `assignee`, `priority`, `status`, `due`.

## Teamwork rules
- We manage tasks with [GitHub Issues and Projects](https://github.com/reaksasor001-svg/Team-Task-Board/issues).
- Nobody pushes directly to `main`. We work on our own branch and open a pull request.
- Another member reviews each pull request before it is merged.
- Never push passwords or the `.env` file.

## Screenshots
_Add screenshots of the task board here._

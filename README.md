# Team-Task-Board
# Team Task Board

A web app where a team can create tasks, assign them to members and track them from **To Do** to **Done**. This is our JavaScript team project at Passerelles Numériques Cambodia (WEP Generation 2027).

**Live site:** _add the link after deployment_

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

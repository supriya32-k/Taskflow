# TaskFlow – Smart Project Management Platform

TaskFlow is a full-stack SaaS Project Management Platform built with the MERN stack and an official **Model Context Protocol (MCP)** server using **Streamable HTTP** transport. Users manage projects, tasks, team members, deadlines, and analytics through the web dashboard while connecting **Claude** externally via MCP to perform natural-language operations directly against MongoDB.

> **No Embedded AI**: TaskFlow contains zero LLM APIs, AI SDKs, or AI API keys. All reasoning and natural-language understanding happen inside Claude externally, while TaskFlow exposes authenticated MCP tools backed by real MongoDB persistence.

---

## Architecture & Folder Structure

```text
taskflow/
├── backend/                     # Express REST API + Mongoose ODM + mounts MCP router at /mcp
│   ├── src/
│   │   ├── config/              # env.js, db.js (MongoDB Atlas connection)
│   │   ├── models/              # User, Project, Task, TeamMember, Activity
│   │   ├── middleware/          # JWT/MCP auth, express-validator handler, centralized error handler
│   │   ├── services/            # Business logic shared by REST controllers and MCP tools
│   │   ├── controllers/         # HTTP request/response handlers
│   │   ├── routes/              # Express route definitions
│   │   ├── utils/               # ApiError, ObjectId/date helpers
│   │   ├── tests/               # End-to-end API + MCP integration tests
│   │   ├── app.js               # Express app, CORS, REST routes, /mcp mount
│   │   └── server.js            # Production entrypoint
│   └── package.json
├── mcp-server/                  # Dedicated MCP Server module (@modelcontextprotocol/sdk)
│   ├── src/
│   │   ├── tools/               # 14 Zod-validated MCP tools (projects, tasks, team, dashboard)
│   │   ├── utils/               # Structured MCP success/error response formatting
│   │   ├── createMcpServer.js   # Registers all 14 tools scoped to authenticated userId
│   │   ├── transport.js         # StreamableHTTPServerTransport with per-user session isolation
│   │   └── index.js             # Exports router & standalone MCP server launcher
│   └── package.json
├── frontend/                    # React + Vite + Tailwind CSS + Recharts SPA
│   ├── src/
│   │   ├── components/          # Layout, Sidebar, Modals, Badges, ProgressBar
│   │   ├── context/             # AuthContext (JWT session persistence)
│   │   ├── pages/               # Login, Register, Dashboard, Projects, ProjectDetails, Tasks, Team, Calendar, Analytics, Settings
│   │   ├── services/            # Axios client & domain API modules
│   │   └── utils/               # Date & status formatters
│   ├── vercel.json              # SPA rewrites for Vercel
│   └── package.json
└── render.yaml                  # Render blueprint for backend + MCP server
```

---

## Implemented MCP Tools (14)

Every tool validates inputs with Zod, enforces user-level ownership (`userId`), logs an activity entry (`source: 'mcp'`), and saves changes to MongoDB:

1. `create_project` (`project_name`, `description`, `start_date`, `deadline`, `priority`, `status`)
2. `list_projects` (`status`)
3. `get_project_details` (`project_id`)
4. `update_project` (`project_id`, fields to update)
5. `delete_project` (`project_id`)
6. `create_task` (`project_id`, `title`, `description`, `assignee`, `priority`, `deadline`, `status`)
7. `list_tasks` (`project_id`, `status`, `priority`, `assignee`)
8. `update_task` (`task_id`, fields to update)
9. `delete_task` (`task_id`)
10. `assign_task` (`task_id`, `assignee_id`)
11. `update_task_status` (`task_id`, `status`)
12. `get_dashboard_summary` (none)
13. `get_overdue_tasks` (`project_id`)
14. `get_team_members` (none)

---

## Local Setup & Development

### Prerequisites
- Node.js 20+
- MongoDB Atlas connection string (or local MongoDB running on `mongodb://127.0.0.1:27017/taskflow`)

### 1. Install Dependencies
```bash
cd mcp-server && npm install
cd ../backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` in `backend/` and `frontend/`:

**`backend/.env`:**
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/taskflow?retryWrites=true&w=majority
JWT_SECRET=your-64-char-random-secret
JWT_EXPIRES_IN=7d
CORS_ORIGINS=http://localhost:5173
PUBLIC_BASE_URL=http://localhost:5000
```

**`frontend/.env`:**
```env
VITE_API_URL=http://localhost:5000/api
VITE_MCP_URL=http://localhost:5000/mcp
```

### 3. Run Locally
In terminal 1 (Backend + MCP server on `http://localhost:5000`):
```bash
cd backend
npm run dev
```

In terminal 2 (Frontend on `http://localhost:5173`):
```bash
cd frontend
npm run dev
```

*(Optional)* Run the MCP server standalone on port `5001`:
```bash
cd mcp-server
npm run dev
```

---

## Running Automated Tests

Ensure MongoDB is running locally on `127.0.0.1:27017` (or set `TEST_MONGODB_URI`), then run:

```bash
cd backend
npm test
```

This runs an end-to-end integration test covering registration, login, MCP token generation, official `@modelcontextprotocol/sdk` Streamable HTTP client connection, all 14 MCP tools, cross-user isolation, invalid ID handling, and REST API editing persistence.

---

## Connecting Claude to TaskFlow MCP

1. Log in to TaskFlow and open **Profile & Settings** (`/settings`).
2. Click **Generate MCP Token** to create your personal `tf_mcp_...` access token.
3. Connect Claude using your public MCP endpoint (`https://<your-render-service>.onrender.com/mcp`):

### Option A: Claude Code CLI
```bash
claude mcp add --transport http taskflow https://<your-render-service>.onrender.com/mcp \
  --header "Authorization: Bearer <YOUR_TASKFLOW_MCP_TOKEN>"
```

### Option B: Claude Desktop (`claude_desktop_config.json`)
```json
{
  "mcpServers": {
    "taskflow": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://<your-render-service>.onrender.com/mcp",
        "--header",
        "Authorization: Bearer <YOUR_TASKFLOW_MCP_TOKEN>"
      ]
    }
  }
}
```

### Example Prompts in Claude
- *"Create a project called Website Redesign with High priority and deadline 2026-12-20."*
- *"Add three tasks under Website Redesign: Design Homepage, Build Header, and QA Testing."*
- *"Assign Design Homepage to John and change its status to In Progress."*
- *"Show all overdue tasks and summarize my dashboard."*

---

## Production Deployment

### 1. MongoDB Atlas
1. Create a free M0 cluster on MongoDB Atlas.
2. Create a database user and allow network access (`0.0.0.0/0` for Render dynamic IPs).
3. Copy the SRV connection string for `MONGODB_URI`.

### 2. Backend & MCP Server on Render
1. Push this repository to GitHub.
2. Create a new **Web Service** on Render (or import `render.yaml`):
   - **Build Command:** `cd mcp-server && npm install && cd ../backend && npm install`
   - **Start Command:** `cd backend && npm start`
   - **Health Check Path:** `/api/health`
3. Set Environment Variables on Render:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your-atlas-uri>`
   - `JWT_SECRET=<strong-random-secret>`
   - `CORS_ORIGINS=https://<your-vercel-app>.vercel.app`
   - `PUBLIC_BASE_URL=https://<your-render-app>.onrender.com`
4. Your public MCP endpoint will be `https://<your-render-app>.onrender.com/mcp`.

### 3. Frontend on Vercel
1. Import the GitHub repository in Vercel and set **Root Directory** to `frontend`.
2. Framework preset: **Vite**.
3. Set Environment Variables in Vercel:
   - `VITE_API_URL=https://<your-render-app>.onrender.com/api`
   - `VITE_MCP_URL=https://<your-render-app>.onrender.com/mcp`
4. Deploy. Update `CORS_ORIGINS` on Render if your Vercel domain changes.

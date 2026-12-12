import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import mongoose from 'mongoose';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';
import { Project } from '../models/Project.js';
import { Task } from '../models/Task.js';
import { TeamMember } from '../models/TeamMember.js';
import { Activity } from '../models/Activity.js';

const TEST_MONGO_URI =
  process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/taskflow_test';

let server;
let baseUrl;

async function apiRequest(path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

function parseToolResult(result) {
  assert.ok(result.content?.length > 0, 'Tool result should have content');
  return JSON.parse(result.content[0].text);
}

test.before(async () => {
  await connectDB(TEST_MONGO_URI);
  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    Task.deleteMany({}),
    TeamMember.deleteMany({}),
    Activity.deleteMany({}),
  ]);

  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.dropDatabase();
  }
  await disconnectDB();
});

test('End-to-end TaskFlow REST API, MCP Server (14 tools), and User Isolation workflow', async () => {
  // 1. Register User A & User B
  const regA = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Alice Founder',
      email: 'alice@taskflow.dev',
      password: 'password123',
      role: 'Founder',
    },
  });
  assert.equal(regA.status, 201);
  assert.ok(regA.json.data.token);
  const jwtA = regA.json.data.token;

  const regB = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Bob Manager',
      email: 'bob@taskflow.dev',
      password: 'password123',
      role: 'PM',
    },
  });
  assert.equal(regB.status, 201);
  const jwtB = regB.json.data.token;

  // Verify duplicate email rejected
  const dupReg = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Alice Duplicate',
      email: 'alice@taskflow.dev',
      password: 'password123',
    },
  });
  assert.equal(dupReg.status, 409);

  // 2. Login User A
  const loginA = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email: 'alice@taskflow.dev', password: 'password123' },
  });
  assert.equal(loginA.status, 200);

  // 3. Generate MCP Token for User A
  const mcpTokenRes = await apiRequest('/api/auth/mcp-token', {
    method: 'POST',
    token: jwtA,
  });
  assert.equal(mcpTokenRes.status, 201);
  const mcpTokenA = mcpTokenRes.json.data.mcpToken;
  assert.ok(mcpTokenA.startsWith('tf_mcp_'));

  // 4. Add Team Member "John" for User A
  const memberRes = await apiRequest('/api/team', {
    method: 'POST',
    token: jwtA,
    body: { name: 'John Doe', email: 'john@taskflow.dev', role: 'UI Designer' },
  });
  assert.equal(memberRes.status, 201);
  const johnId = memberRes.json.data.member._id;

  // 5. Verify unauthenticated /mcp requests are rejected
  const unauthMcp = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }),
  });
  assert.equal(unauthMcp.status, 401);

  // 6. Connect official MCP Client as User A
  const clientA = new Client({ name: 'test-claude-client', version: '1.0.0' });
  const transportA = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${mcpTokenA}`,
      },
    },
  });
  await clientA.connect(transportA);

  // 7. Verify all 14 required MCP tools are registered
  const toolsList = await clientA.listTools();
  const toolNames = toolsList.tools.map((t) => t.name).sort();
  const expectedTools = [
    'assign_task',
    'create_project',
    'create_task',
    'delete_project',
    'delete_task',
    'get_dashboard_summary',
    'get_overdue_tasks',
    'get_project_details',
    'get_team_members',
    'list_projects',
    'list_tasks',
    'update_project',
    'update_task',
    'update_task_status',
  ];
  assert.deepEqual(toolNames, expectedTools);

  // 8. MCP creates project "Website Redesign"
  const createProjRes = parseToolResult(
    await clientA.callTool({
      name: 'create_project',
      arguments: {
        project_name: 'Website Redesign',
        description: 'Modernize marketing site and SaaS onboarding',
        start_date: '2026-12-01',
        deadline: '2026-12-20',
        priority: 'High',
      },
    })
  );
  assert.equal(createProjRes.success, true);
  const projectId = createProjRes.data.project._id;

  // Verify project appears in frontend REST API
  const restProjects = await apiRequest('/api/projects', { token: jwtA });
  assert.equal(restProjects.status, 200);
  assert.equal(restProjects.json.data.projects.length, 1);
  assert.equal(restProjects.json.data.projects[0].name, 'Website Redesign');

  // 9. MCP creates 3 tasks under that project
  const t1Res = parseToolResult(
    await clientA.callTool({
      name: 'create_task',
      arguments: {
        project_id: projectId,
        title: 'Design Homepage',
        description: 'Hero section and responsive layout',
        assignee: 'John Doe',
        priority: 'High',
        deadline: '2026-12-20',
      },
    })
  );
  assert.equal(t1Res.success, true);
  const task1Id = t1Res.data.task._id;
  assert.equal(t1Res.data.task.assigneeId._id, johnId);

  const t2Res = parseToolResult(
    await clientA.callTool({
      name: 'create_task',
      arguments: {
        project_id: projectId,
        title: 'Implement Navigation',
        priority: 'Medium',
        deadline: '2026-12-22',
      },
    })
  );
  assert.equal(t2Res.success, true);
  const task2Id = t2Res.data.task._id;

  const t3Res = parseToolResult(
    await clientA.callTool({
      name: 'create_task',
      arguments: {
        project_id: projectId,
        title: 'Audit Legacy Redirects',
        priority: 'Critical',
        deadline: '2025-01-10', // Overdue
      },
    })
  );
  assert.equal(t3Res.success, true);

  // Verify all 3 tasks appear in REST API
  const restProjDetails = await apiRequest(`/api/projects/${projectId}`, { token: jwtA });
  assert.equal(restProjDetails.status, 200);
  assert.equal(restProjDetails.json.data.tasks.length, 3);

  // 10. MCP updates task status -> "In Progress" -> "Completed"
  const statusRes = parseToolResult(
    await clientA.callTool({
      name: 'update_task_status',
      arguments: { task_id: task1Id, status: 'In Progress' },
    })
  );
  assert.equal(statusRes.data.task.status, 'In Progress');

  const completeRes = parseToolResult(
    await clientA.callTool({
      name: 'update_task_status',
      arguments: { task_id: task1Id, status: 'Completed' },
    })
  );
  assert.equal(completeRes.data.task.status, 'Completed');

  // Verify dashboard reflects updated status and 33% completion
  const dashRest = await apiRequest('/api/analytics/dashboard', { token: jwtA });
  assert.equal(dashRest.status, 200);
  assert.equal(dashRest.json.data.metrics.totalProjects, 1);
  assert.equal(dashRest.json.data.metrics.totalTasks, 3);
  assert.equal(dashRest.json.data.metrics.completedTasks, 1);
  assert.equal(dashRest.json.data.metrics.overdueTasks, 1);
  assert.equal(dashRest.json.data.metrics.overallCompletionPercentage, 33);

  // Check MCP get_dashboard_summary, get_overdue_tasks, get_team_members, assign_task, update_task, update_project
  const mcpDash = parseToolResult(
    await clientA.callTool({ name: 'get_dashboard_summary', arguments: {} })
  );
  assert.equal(mcpDash.data.metrics.overdueTasks, 1);

  const overdueRes = parseToolResult(
    await clientA.callTool({ name: 'get_overdue_tasks', arguments: { project_id: projectId } })
  );
  assert.equal(overdueRes.data.count, 1);
  assert.equal(overdueRes.data.tasks[0].title, 'Audit Legacy Redirects');

  const teamMcp = parseToolResult(
    await clientA.callTool({ name: 'get_team_members', arguments: {} })
  );
  assert.equal(teamMcp.data.count, 1);
  assert.equal(teamMcp.data.members[0].completedTasks, 1);

  const assignMcp = parseToolResult(
    await clientA.callTool({
      name: 'assign_task',
      arguments: { task_id: task2Id, assignee_id: johnId },
    })
  );
  assert.equal(assignMcp.data.task.assigneeId._id, johnId);

  const updateProjMcp = parseToolResult(
    await clientA.callTool({
      name: 'update_project',
      arguments: { project_id: projectId, status: 'In Progress' },
    })
  );
  assert.equal(updateProjMcp.data.project.status, 'In Progress');

  // 11. Manually edit task via REST API and verify persistence
  const manualEdit = await apiRequest(`/api/tasks/${task2Id}`, {
    method: 'PUT',
    token: jwtA,
    body: {
      title: 'Implement Responsive Navigation',
      status: 'Review',
      priority: 'High',
    },
  });
  assert.equal(manualEdit.status, 200);
  assert.equal(manualEdit.json.data.task.title, 'Implement Responsive Navigation');

  const refetchTask = await apiRequest(`/api/tasks/${task2Id}`, { token: jwtA });
  assert.equal(refetchTask.json.data.task.title, 'Implement Responsive Navigation');
  assert.equal(refetchTask.json.data.task.status, 'Review');

  // 12. User-level isolation check: User B must NOT see or mutate User A's records
  const restBProjects = await apiRequest('/api/projects', { token: jwtB });
  assert.equal(restBProjects.json.data.projects.length, 0);

  const restBReadA = await apiRequest(`/api/projects/${projectId}`, { token: jwtB });
  assert.equal(restBReadA.status, 404);

  const clientB = new Client({ name: 'test-claude-user-b', version: '1.0.0' });
  const transportB = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${jwtB}` } },
  });
  await clientB.connect(transportB);

  const bListProj = parseToolResult(
    await clientB.callTool({ name: 'list_projects', arguments: {} })
  );
  assert.equal(bListProj.data.count, 0);

  const bGetAProj = await clientB.callTool({
    name: 'get_project_details',
    arguments: { project_id: projectId },
  });
  assert.equal(bGetAProj.isError, true);

  // 13. Invalid ID error handling via MCP
  const badIdRes = await clientA.callTool({
    name: 'get_project_details',
    arguments: { project_id: 'not-a-valid-object-id' },
  });
  assert.equal(badIdRes.isError, true);

  // 14. Delete task and project via MCP
  const delTaskRes = parseToolResult(
    await clientA.callTool({ name: 'delete_task', arguments: { task_id: task2Id } })
  );
  assert.equal(delTaskRes.success, true);

  const delProjRes = parseToolResult(
    await clientA.callTool({ name: 'delete_project', arguments: { project_id: projectId } })
  );
  assert.equal(delProjRes.data.deletedTasksCount, 2);

  await transportA.close();
  await transportB.close();
});

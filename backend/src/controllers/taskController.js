import * as taskService from '../services/taskService.js';

export async function createTask(req, res, next) {
  try {
    const task = await taskService.createTask(req.userId, req.body, { source: 'web' });
    res.status(201).json({ success: true, data: { task } });
  } catch (err) {
    next(err);
  }
}

export async function listTasks(req, res, next) {
  try {
    const tasks = await taskService.listTasks(req.userId, req.query);
    res.json({ success: true, data: { tasks } });
  } catch (err) {
    next(err);
  }
}

export async function getTaskById(req, res, next) {
  try {
    const task = await taskService.getTaskById(req.userId, req.params.id);
    res.json({ success: true, data: { task } });
  } catch (err) {
    next(err);
  }
}

export async function updateTask(req, res, next) {
  try {
    const task = await taskService.updateTask(req.userId, req.params.id, req.body, {
      source: 'web',
    });
    res.json({ success: true, data: { task } });
  } catch (err) {
    next(err);
  }
}

export async function updateTaskStatus(req, res, next) {
  try {
    const task = await taskService.updateTaskStatus(
      req.userId,
      req.params.id,
      req.body.status,
      { source: 'web' }
    );
    res.json({ success: true, data: { task } });
  } catch (err) {
    next(err);
  }
}

export async function assignTask(req, res, next) {
  try {
    const task = await taskService.assignTask(
      req.userId,
      req.params.id,
      req.body.assigneeId ?? req.body.assignee ?? null,
      { source: 'web' }
    );
    res.json({ success: true, data: { task } });
  } catch (err) {
    next(err);
  }
}

export async function deleteTask(req, res, next) {
  try {
    const result = await taskService.deleteTask(req.userId, req.params.id, {
      source: 'web',
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function getOverdueTasks(req, res, next) {
  try {
    const tasks = await taskService.getOverdueTasks(req.userId, req.query);
    res.json({ success: true, data: { tasks } });
  } catch (err) {
    next(err);
  }
}

import * as projectService from '../services/projectService.js';

export async function createProject(req, res, next) {
  try {
    const project = await projectService.createProject(req.userId, req.body, { source: 'web' });
    res.status(201).json({ success: true, data: { project } });
  } catch (err) {
    next(err);
  }
}

export async function listProjects(req, res, next) {
  try {
    const projects = await projectService.listProjects(req.userId, req.query);
    res.json({ success: true, data: { projects } });
  } catch (err) {
    next(err);
  }
}

export async function getProjectDetails(req, res, next) {
  try {
    const result = await projectService.getProjectDetails(req.userId, req.params.id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function updateProject(req, res, next) {
  try {
    const project = await projectService.updateProject(req.userId, req.params.id, req.body, {
      source: 'web',
    });
    res.json({ success: true, data: { project } });
  } catch (err) {
    next(err);
  }
}

export async function deleteProject(req, res, next) {
  try {
    const result = await projectService.deleteProject(req.userId, req.params.id, {
      source: 'web',
    });
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

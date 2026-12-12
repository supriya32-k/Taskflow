import * as teamService from '../services/teamService.js';

export async function createTeamMember(req, res, next) {
  try {
    const member = await teamService.createTeamMember(req.userId, req.body, { source: 'web' });
    res.status(201).json({ success: true, data: { member } });
  } catch (err) {
    next(err);
  }
}

export async function listTeamMembers(req, res, next) {
  try {
    const members = await teamService.listTeamMembers(req.userId);
    res.json({ success: true, data: { members } });
  } catch (err) {
    next(err);
  }
}

export async function getTeamMemberDetails(req, res, next) {
  try {
    const result = await teamService.getTeamMemberDetails(req.userId, req.params.id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

export async function updateTeamMember(req, res, next) {
  try {
    const member = await teamService.updateTeamMember(req.userId, req.params.id, req.body);
    res.json({ success: true, data: { member } });
  } catch (err) {
    next(err);
  }
}

export async function deleteTeamMember(req, res, next) {
  try {
    const result = await teamService.deleteTeamMember(req.userId, req.params.id);
    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
}

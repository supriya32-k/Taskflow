import * as activityService from '../services/activityService.js';

export async function listActivities(req, res, next) {
  try {
    const activities = await activityService.listActivities(req.userId, req.query);
    res.json({ success: true, data: { activities } });
  } catch (err) {
    next(err);
  }
}

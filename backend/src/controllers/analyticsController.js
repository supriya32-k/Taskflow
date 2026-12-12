import * as analyticsService from '../services/analyticsService.js';

export async function getDashboardSummary(req, res, next) {
  try {
    const summary = await analyticsService.getDashboardSummary(req.userId);
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
}

export async function getAnalyticsReport(req, res, next) {
  try {
    const report = await analyticsService.getAnalyticsReport(req.userId);
    res.json({ success: true, data: report });
  } catch (err) {
    next(err);
  }
}

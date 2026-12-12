import mongoose from 'mongoose';
import { ApiError } from './ApiError.js';

export function assertValidObjectId(id, label = 'ID') {
  if (!id || !mongoose.Types.ObjectId.isValid(String(id))) {
    throw new ApiError(400, `Invalid ${label}: "${id}". Expected a valid MongoDB ObjectId.`);
  }
  return new mongoose.Types.ObjectId(String(id));
}

export function parseOptionalDate(value, fieldName = 'date') {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, `Invalid ${fieldName}: "${value}". Expected an ISO or YYYY-MM-DD date.`);
  }
  return parsed;
}

export function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

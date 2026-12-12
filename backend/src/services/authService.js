import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

function sanitizeUser(userDoc) {
  return {
    id: userDoc._id.toString(),
    name: userDoc.name,
    email: userDoc.email,
    role: userDoc.role,
    mcpTokenPrefix: userDoc.mcpTokenPrefix || null,
    mcpTokenCreatedAt: userDoc.mcpTokenCreatedAt || null,
    createdAt: userDoc.createdAt,
  };
}

function signJwt(userId) {
  return jwt.sign({ sub: userId.toString() }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

function hashMcpToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function registerUser({ name, email, password, role }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const user = await User.create({
    name: String(name).trim(),
    email: normalizedEmail,
    password: hashedPassword,
    role: role ? String(role).trim() : 'Workspace Owner',
  });

  const token = signJwt(user._id);
  return {
    user: sanitizeUser(user),
    token,
  };
}

export async function loginUser({ email, password }) {
  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select('+password');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const token = signJwt(user._id);
  return {
    user: sanitizeUser(user),
    token,
  };
}

export async function getProfile(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }
  return sanitizeUser(user);
}

export async function updateProfile(userId, { name, role }) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (name !== undefined) user.name = String(name).trim();
  if (role !== undefined) user.role = String(role).trim();

  await user.save();
  return sanitizeUser(user);
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+password');
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect.');
  }

  user.password = await bcrypt.hash(newPassword, 12);
  await user.save();
  return { message: 'Password updated successfully.' };
}

export async function generateMcpToken(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const rawToken = `tf_mcp_${crypto.randomBytes(28).toString('hex')}`;
  user.mcpTokenHash = hashMcpToken(rawToken);
  user.mcpTokenPrefix = `${rawToken.slice(0, 14)}...`;
  user.mcpTokenCreatedAt = new Date();
  await user.save();

  return {
    mcpToken: rawToken,
    mcpTokenPrefix: user.mcpTokenPrefix,
    mcpTokenCreatedAt: user.mcpTokenCreatedAt,
  };
}

export async function revokeMcpToken(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  user.mcpTokenHash = null;
  user.mcpTokenPrefix = null;
  user.mcpTokenCreatedAt = null;
  await user.save();

  return sanitizeUser(user);
}

export async function verifyAuthToken(rawToken) {
  if (!rawToken || typeof rawToken !== 'string') {
    throw new ApiError(401, 'Authentication token is required.');
  }

  const token = rawToken.trim();

  if (token.startsWith('tf_mcp_')) {
    const tokenHash = hashMcpToken(token);
    const user = await User.findOne({ mcpTokenHash: tokenHash });
    if (!user) {
      throw new ApiError(401, 'Invalid or revoked MCP access token.');
    }
    return {
      userId: user._id.toString(),
      user: sanitizeUser(user),
      authType: 'mcp_token',
    };
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new ApiError(401, 'Invalid or expired authentication token.');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'User account no longer exists.');
  }

  return {
    userId: user._id.toString(),
    user: sanitizeUser(user),
    authType: 'jwt',
  };
}

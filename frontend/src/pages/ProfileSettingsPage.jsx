import { useState } from 'react';
import { Copy, Check, KeyRound, Shield, Terminal, Trash2, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { authApi } from '../services/authApi.js';
import { getApiErrorMessage, MCP_ENDPOINT_URL } from '../services/api.js';
import { Card } from '../components/common/Card.jsx';
import { formatDate } from '../utils/formatters.js';

export function ProfileSettingsPage() {
  const { user, refreshUser } = useAuth();
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '',
    role: user?.role || '',
  });
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
  });
  const [passwordMsg, setPasswordMsg] = useState({ type: '', text: '' });
  const [savingPassword, setSavingPassword] = useState(false);

  const [generatedToken, setGeneratedToken] = useState('');
  const [tokenLoading, setTokenLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  const handleCopy = async (label, value) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(label);
    setTimeout(() => setCopiedKey(''), 2000);
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setProfileMsg({ type: '', text: '' });
    setSavingProfile(true);
    try {
      await authApi.updateMe(profileForm);
      await refreshUser();
      setProfileMsg({ type: 'success', text: 'Profile updated successfully.' });
    } catch (err) {
      setProfileMsg({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordMsg({ type: '', text: '' });
    setSavingPassword(true);
    try {
      await authApi.updatePassword(passwordForm);
      setPasswordForm({ currentPassword: '', newPassword: '' });
      setPasswordMsg({ type: 'success', text: 'Password updated successfully.' });
    } catch (err) {
      setPasswordMsg({ type: 'error', text: getApiErrorMessage(err) });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleGenerateToken = async () => {
    setTokenLoading(true);
    try {
      const res = await authApi.generateMcpToken();
      setGeneratedToken(res.mcpToken);
      await refreshUser();
    } finally {
      setTokenLoading(false);
    }
  };

  const handleRevokeToken = async () => {
    if (!window.confirm('Revoke your active MCP access token? Claude will no longer be able to connect with it.')) {
      return;
    }
    setTokenLoading(true);
    try {
      await authApi.revokeMcpToken();
      setGeneratedToken('');
      await refreshUser();
    } finally {
      setTokenLoading(false);
    }
  };

  const displayToken = generatedToken || '<YOUR_TASKFLOW_MCP_TOKEN>';
  const claudeCodeCmd = `claude mcp add --transport http taskflow ${MCP_ENDPOINT_URL} --header "Authorization: Bearer ${displayToken}"`;
  const isLocalHttp = MCP_ENDPOINT_URL.startsWith('http://');
  const claudeDesktopConfig = JSON.stringify(
    {
      mcpServers: {
        taskflow: {
          command: 'npx',
          args: [
            '-y',
            'mcp-remote',
            MCP_ENDPOINT_URL,
            ...(isLocalHttp ? ['--allow-http'] : []),
            '--transport',
            'http-only',
            '--header',
            `Authorization: Bearer ${displayToken}`,
          ],
        },
      },
    },
    null,
    2
  );

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Profile & Settings</h1>
        <p className="text-sm text-slate-500 mt-1">
          Manage your account credentials and connect Claude externally via MCP.
        </p>
      </div>

      {/* Claude MCP Integration Card */}
      <Card className="p-6 border-indigo-200/80">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <Terminal className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Claude MCP Connection (Streamable HTTP)
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                Generate a personal MCP access token so Claude can create projects, manage tasks,
                assign teammates, and read your dashboard securely.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleGenerateToken}
              disabled={tokenLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium disabled:opacity-60"
            >
              <KeyRound className="w-4 h-4" />
              {user?.mcpTokenPrefix ? 'Regenerate Token' : 'Generate MCP Token'}
            </button>
            {user?.mcpTokenPrefix && (
              <button
                type="button"
                onClick={handleRevokeToken}
                disabled={tokenLoading}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-sm font-medium"
              >
                <Trash2 className="w-4 h-4" />
                Revoke
              </button>
            )}
          </div>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">
              Public MCP Endpoint
            </label>
            <div className="flex items-center gap-2">
              <code className="flex-1 px-3 py-2 rounded-lg bg-slate-100 text-slate-800 text-xs font-mono overflow-x-auto">
                {MCP_ENDPOINT_URL}
              </code>
              <button
                type="button"
                onClick={() => handleCopy('endpoint', MCP_ENDPOINT_URL)}
                className="p-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600"
                title="Copy endpoint URL"
              >
                {copiedKey === 'endpoint' ? (
                  <Check className="w-4 h-4 text-emerald-600" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {user?.mcpTokenPrefix && !generatedToken && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
              Active token: <code className="font-mono font-semibold">{user.mcpTokenPrefix}</code>{' '}
              (created {formatDate(user.mcpTokenCreatedAt)}). Regenerate if you need to copy it again.
            </div>
          )}

          {generatedToken && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
              <p className="text-xs font-semibold text-emerald-800">
                Copy your new MCP Access Token now — it will not be shown again:
              </p>
              <div className="flex items-center gap-2">
                <code className="flex-1 px-3 py-2 rounded-lg bg-white border border-emerald-200 text-emerald-900 text-xs font-mono break-all">
                  {generatedToken}
                </code>
                <button
                  type="button"
                  onClick={() => handleCopy('token', generatedToken)}
                  className="p-2 rounded-lg bg-white border border-emerald-200 hover:bg-emerald-100 text-emerald-700"
                >
                  {copiedKey === 'token' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Claude Code CLI Command
              </span>
              <button
                type="button"
                onClick={() => handleCopy('cli', claudeCodeCmd)}
                className="text-xs text-indigo-600 hover:underline inline-flex items-center gap-1"
              >
                {copiedKey === 'cli' ? 'Copied' : 'Copy command'}
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto">
              {claudeCodeCmd}
            </pre>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Claude Desktop Config (claude_desktop_config.json)
              </span>
              <button
                type="button"
                onClick={() => handleCopy('desktop', claudeDesktopConfig)}
                className="text-xs text-indigo-600 hover:underline inline-flex items-center gap-1"
              >
                {copiedKey === 'desktop' ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto">
              {claudeDesktopConfig}
            </pre>
          </div>
        </div>
      </Card>

      {/* Profile & Password */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <UserIcon className="w-4 h-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Profile Details</h2>
          </div>
          <form onSubmit={handleProfileSubmit} className="space-y-4">
            {profileMsg.text && (
              <div
                className={`p-3 rounded-lg text-xs border ${
                  profileMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {profileMsg.text}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                disabled
                value={user?.email || ''}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Role</label>
              <input
                type="text"
                value={profileForm.role}
                onChange={(e) => setProfileForm({ ...profileForm, role: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium disabled:opacity-60"
            >
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="w-4 h-4 text-indigo-600" />
            <h2 className="text-base font-semibold text-slate-900">Change Password</h2>
          </div>
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            {passwordMsg.text && (
              <div
                className={`p-3 rounded-lg text-xs border ${
                  passwordMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {passwordMsg.text}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Current Password
              </label>
              <input
                type="password"
                required
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                }
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-medium disabled:opacity-60"
            >
              {savingPassword ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </Card>
      </div>
    </div>
  );
}

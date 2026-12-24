import React, { useState } from 'react';
import { adminApiFetch, setStoredToken } from '../utils/authApi';

export default function AdminLogin({ onLoginSuccess, notice = '' }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(notice || '');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await adminApiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username: username.trim(), password })
      });
      if (!res?.token || !res?.user) {
        throw new Error('Unexpected response from auth server');
      }
      setStoredToken(res.token);
      onLoginSuccess(res.user, res.token);
    } catch (err) {
      setError(err?.message || 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen ff-bg-mesh tactical-grid flex items-center justify-center p-4 text-white font-rajdhani">
      <div className="w-full max-w-md bg-[#130826]/95 border border-purple-500/40 rounded-lg shadow-[0_0_50px_rgba(123,75,229,0.28)] p-7 backdrop-blur-xl">
        <div className="flex items-center justify-between mb-6 pb-4 border-b border-purple-800/60">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-cyan-300 font-bold">
              Esports Production Control
            </p>
            <h1 className="font-esports font-black text-3xl uppercase tracking-wide text-[#F6C33B] leading-none mt-1">
              ADMIN SIGN IN
            </h1>
          </div>
          <a
            href="/"
            className="text-xs px-3 py-1.5 rounded bg-purple-950/80 border border-purple-700/60 text-purple-200 hover:border-cyan-400 hover:text-cyan-300 transition"
          >
            Live View
          </a>
        </div>

        {(error || notice) && (
          <div className="mb-4 px-3.5 py-2.5 rounded bg-red-950/80 border border-red-500/60 text-red-200 text-sm font-semibold">
            {error || notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs uppercase tracking-wider text-purple-200 font-bold mb-1.5">
              Username
            </label>
            <input
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              placeholder="owner"
              className="w-full px-3.5 py-2.5 rounded bg-[#0b0417] border border-purple-700/60 text-white placeholder-purple-400/40 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-purple-200 font-bold mb-1.5">
              Password
            </label>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••••••"
              className="w-full px-3.5 py-2.5 rounded bg-[#0b0417] border border-purple-700/60 text-white placeholder-purple-400/40 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded font-esports font-black text-lg uppercase tracking-wider bg-gradient-to-r from-[#F6C33B] to-[#ffa800] text-[#170c00] hover:brightness-110 active:scale-[0.99] transition disabled:opacity-60 shadow-lg"
          >
            {loading ? 'AUTHENTICATING...' : 'ENTER CONTROL ROOM'}
          </button>
        </form>

        <p className="mt-5 text-xs text-purple-300/70 text-center">
          Sessions expire after 24h and can be revoked instantly by Super Admin.
        </p>
      </div>
    </div>
  );
}


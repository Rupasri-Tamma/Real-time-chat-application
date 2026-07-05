import { useState, FormEvent } from 'react';
import { X, User } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import Avatar from '../ui/Avatar';

interface Props {
  onClose: () => void;
}

const STATUS_OPTIONS = [
  { value: 'online', label: 'Online', color: 'bg-green-400' },
  { value: 'away', label: 'Away', color: 'bg-yellow-400' },
  { value: 'offline', label: 'Appear Offline', color: 'bg-surface-500' },
] as const;

export default function ProfileModal({ onClose }: Props) {
  const { profile, updateProfile } = useAuth();
  const [username, setUsername] = useState(profile?.username ?? '');
  const [status, setStatus] = useState<'online' | 'away' | 'offline'>(profile?.status ?? 'online');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await updateProfile({ username: username.trim(), status });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    }
    setLoading(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-sm bg-surface-900 border border-surface-700 rounded-2xl shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-800">
          <div className="flex items-center gap-2">
            <User className="w-5 h-5 text-primary-400" />
            <h2 className="font-semibold text-white">Profile Settings</h2>
          </div>
          <button onClick={onClose} className="text-surface-500 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-5">
          <div className="flex flex-col items-center gap-3">
            {profile && (
              <Avatar username={profile.username} avatarUrl={profile.avatar_url} size="lg" status={status} showStatus />
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-surface-300 mb-1.5">Username</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full bg-surface-800 border border-surface-600 rounded-lg px-4 py-2.5 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-primary-500 transition-colors"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-surface-300 mb-2">Status</label>
            <div className="flex flex-col gap-1.5">
              {STATUS_OPTIONS.map((opt) => (
                <label key={opt.value} className="flex items-center gap-3 cursor-pointer p-2 rounded-lg hover:bg-surface-800 transition-colors">
                  <input
                    type="radio"
                    name="status"
                    value={opt.value}
                    checked={status === opt.value}
                    onChange={() => setStatus(opt.value)}
                    className="sr-only"
                  />
                  <span className={`w-2.5 h-2.5 rounded-full ${opt.color}`} />
                  <span className="text-sm text-surface-200">{opt.label}</span>
                  {status === opt.value && (
                    <span className="ml-auto">
                      <svg className="w-4 h-4 text-primary-400" fill="none" viewBox="0 0 16 16">
                        <path d="M3 8l3 3 7-7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </span>
                  )}
                </label>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-xs text-red-400 bg-red-950/50 border border-red-800 rounded-lg px-3 py-2">{error}</p>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-sm text-surface-400 hover:text-white transition-colors">
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-sm font-medium bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-white rounded-lg transition-colors"
            >
              {saved ? 'Saved!' : loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

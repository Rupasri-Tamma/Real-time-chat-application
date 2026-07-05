interface AvatarProps {
  username: string;
  avatarUrl?: string | null;
  status?: 'online' | 'offline' | 'away';
  size?: 'sm' | 'md' | 'lg';
  showStatus?: boolean;
}

const SIZE = {
  sm: 'w-7 h-7 text-xs',
  md: 'w-9 h-9 text-sm',
  lg: 'w-11 h-11 text-base',
};

const STATUS_COLOR = {
  online: 'bg-green-400',
  away: 'bg-yellow-400',
  offline: 'bg-surface-500',
};

function initials(username: string) {
  return username.slice(0, 2).toUpperCase();
}

function colorFromName(name: string) {
  const colors = [
    'bg-blue-600', 'bg-cyan-600', 'bg-teal-600',
    'bg-green-600', 'bg-orange-600', 'bg-red-600',
    'bg-pink-600', 'bg-rose-600',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return colors[Math.abs(hash) % colors.length];
}

export default function Avatar({ username, avatarUrl, status, size = 'md', showStatus = false }: AvatarProps) {
  return (
    <div className="relative shrink-0">
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={username}
          className={`${SIZE[size]} rounded-full object-cover`}
        />
      ) : (
        <div className={`${SIZE[size]} ${colorFromName(username)} rounded-full flex items-center justify-center font-medium text-white`}>
          {initials(username)}
        </div>
      )}
      {showStatus && status && (
        <span
          className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-surface-900 ${STATUS_COLOR[status]}`}
        />
      )}
    </div>
  );
}

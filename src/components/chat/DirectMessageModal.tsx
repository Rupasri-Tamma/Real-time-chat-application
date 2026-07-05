import { useState, useEffect, useCallback } from 'react';
import { X, Search, MessageCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Profile, Room } from '../../types';
import Avatar from '../ui/Avatar';

interface Props {
  onClose: () => void;
  onCreated: (room: Room) => void;
}

export default function DirectMessageModal({ onClose, onCreated }: Props) {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState<string | null>(null);

  const search = useCallback(async (q: string) => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .neq('id', user.id)
      .ilike('username', `%${q}%`)
      .limit(10);
    setProfiles(data ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    search(query);
  }, [query, search]);

  async function openDM(targetProfile: Profile) {
    if (!user) return;
    setCreating(targetProfile.id);

    // Check if DM already exists between these two users
    const { data: existingMembers } = await supabase
      .from('room_members')
      .select('room_id')
      .eq('user_id', user.id);

    if (existingMembers && existingMembers.length > 0) {
      const roomIds = existingMembers.map((m) => m.room_id);
      const { data: sharedRooms } = await supabase
        .from('room_members')
        .select('room_id, rooms(id, name, is_direct, created_by, description, created_at)')
        .eq('user_id', targetProfile.id)
        .in('room_id', roomIds);

      if (sharedRooms) {
        const existing = sharedRooms.find((r) => (r.rooms as unknown as Room).is_direct);
        if (existing) {
          setCreating(null);
          onCreated(existing.rooms as unknown as Room);
          return;
        }
      }
    }

    // Create new DM room
    const dmName = [user.id, targetProfile.id].sort().join('-dm-');
    const { data: room, error } = await supabase
      .from('rooms')
      .insert({ name: dmName, is_direct: true, created_by: user.id })
      .select()
      .maybeSingle();

    if (error || !room) {
      setCreating(null);
      return;
    }

    await supabase.from('room_members').insert([
      { room_id: room.id, user_id: user.id },
      { room_id: room.id, user_id: targetProfile.id },
    ]);

    setCreating(null);
    onCreated(room as Room);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-md bg-surface-900 border border-surface-700 rounded-2xl shadow-2xl animate-slide-up">
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-800">
          <div className="flex items-center gap-2">
            <MessageCircle className="w-5 h-5 text-primary-400" />
            <h2 className="font-semibold text-white">New Direct Message</h2>
          </div>
          <button onClick={onClose} className="text-surface-500 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-500" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by username..."
              className="w-full bg-surface-800 border border-surface-600 rounded-lg pl-10 pr-4 py-2.5 text-sm text-white placeholder-surface-500 focus:outline-none focus:border-primary-500 transition-colors"
            />
          </div>

          <div className="max-h-64 overflow-y-auto scrollbar-thin">
            {loading && (
              <div className="flex justify-center py-6">
                <div className="w-5 h-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
            {!loading && profiles.length === 0 && (
              <p className="text-center text-surface-500 text-sm py-6">No users found</p>
            )}
            {!loading && profiles.map((p) => (
              <button
                key={p.id}
                onClick={() => openDM(p)}
                disabled={creating === p.id}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-surface-800 transition-colors disabled:opacity-60"
              >
                <Avatar username={p.username} avatarUrl={p.avatar_url} size="md" status={p.status} showStatus />
                <div className="flex-1 min-w-0 text-left">
                  <p className="text-sm font-medium text-white">{p.username}</p>
                  <p className="text-xs text-surface-500 capitalize">{p.status}</p>
                </div>
                {creating === p.id && (
                  <div className="w-4 h-4 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

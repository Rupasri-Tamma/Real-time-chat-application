import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { Profile } from '../../types';
import Avatar from '../ui/Avatar';

interface Props {
  roomId: string;
}

interface Member {
  user_id: string;
  profiles: Profile;
}

export default function MembersPanel({ roomId }: Props) {
  const [members, setMembers] = useState<Member[]>([]);

  const fetchMembers = useCallback(async () => {
    const { data } = await supabase
      .from('room_members')
      .select('user_id, profiles(*)')
      .eq('room_id', roomId);
    setMembers((data ?? []) as unknown as Member[]);
  }, [roomId]);

  useEffect(() => {
    fetchMembers();

    const channel = supabase
      .channel(`members-${roomId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        () => fetchMembers()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_members', filter: `room_id=eq.${roomId}` },
        () => fetchMembers()
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [roomId, fetchMembers]);

  const online = members.filter((m) => m.profiles?.status === 'online');
  const away = members.filter((m) => m.profiles?.status === 'away');
  const offline = members.filter((m) => m.profiles?.status === 'offline');

  const groups = [
    { label: 'Online', members: online, color: 'text-green-400' },
    { label: 'Away', members: away, color: 'text-yellow-400' },
    { label: 'Offline', members: offline, color: 'text-surface-500' },
  ].filter((g) => g.members.length > 0);

  return (
    <div className="w-56 shrink-0 border-l border-surface-800 flex flex-col bg-surface-950 overflow-y-auto scrollbar-thin">
      <div className="px-4 py-3 border-b border-surface-800">
        <h3 className="text-xs font-semibold text-surface-400 uppercase tracking-wider">
          Members — {members.length}
        </h3>
      </div>

      <div className="flex-1 py-2">
        {groups.map((group) => (
          <div key={group.label} className="mb-4">
            <p className="px-4 mb-1 text-xs font-semibold text-surface-600 uppercase tracking-wider">
              {group.label} — {group.members.length}
            </p>
            {group.members.map((m) => (
              <div key={m.user_id} className="flex items-center gap-2.5 px-3 py-1.5 hover:bg-surface-900 transition-colors rounded mx-1">
                <Avatar
                  username={m.profiles?.username ?? '?'}
                  avatarUrl={m.profiles?.avatar_url}
                  size="sm"
                  status={m.profiles?.status}
                  showStatus
                />
                <span className={`text-sm truncate ${m.profiles?.status === 'offline' ? 'text-surface-500' : 'text-surface-200'}`}>
                  {m.profiles?.username ?? 'Unknown'}
                </span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

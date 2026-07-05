import { useEffect, useState, useCallback } from 'react';
import { Hash, Plus, Search, LogOut, User, ChevronDown, ChevronRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Room, Profile } from '../../types';
import Avatar from '../ui/Avatar';
import CreateRoomModal from './CreateRoomModal';
import DirectMessageModal from './DirectMessageModal';
import ProfileModal from './ProfileModal';

interface Props {
  activeRoomId: string | null;
  onSelectRoom: (room: Room) => void;
}

export default function Sidebar({ activeRoomId, onSelectRoom }: Props) {
  const { user, profile, signOut } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [search, setSearch] = useState('');
  const [showRooms, setShowRooms] = useState(true);
  const [showDMs, setShowDMs] = useState(true);
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [showDMModal, setShowDMModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [dmProfiles, setDmProfiles] = useState<Record<string, Profile>>({});

  const fetchRooms = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from('room_members')
      .select('room_id, rooms(*)')
      .eq('user_id', user.id)
      .order('joined_at', { ascending: false });

    if (data) {
      const roomList = data.map((d) => d.rooms as unknown as Room);
      setRooms(roomList);

      // Fetch DM partner profiles
      const directRooms = roomList.filter((r) => r.is_direct);
      if (directRooms.length > 0) {
        const { data: members } = await supabase
          .from('room_members')
          .select('room_id, user_id, profiles(*)')
          .in('room_id', directRooms.map((r) => r.id))
          .neq('user_id', user.id);

        if (members) {
          const map: Record<string, Profile> = {};
          for (const m of members) {
            map[m.room_id] = m.profiles as unknown as Profile;
          }
          setDmProfiles(map);
        }
      }
    }
  }, [user]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  // Realtime: listen for new room_members records for this user
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel('sidebar-room-members')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_members', filter: `user_id=eq.${user.id}` },
        () => fetchRooms()
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user, fetchRooms]);

  const publicRooms = rooms.filter((r) => !r.is_direct);
  const directRooms = rooms.filter((r) => r.is_direct);

  const filtered = (list: Room[]) =>
    list.filter((r) => {
      const name = r.is_direct
        ? (dmProfiles[r.id]?.username ?? r.name)
        : r.name;
      return name.toLowerCase().includes(search.toLowerCase());
    });

  function getRoomLabel(room: Room) {
    if (room.is_direct) {
      return dmProfiles[room.id]?.username ?? '...';
    }
    return room.name;
  }

  function getDMStatus(room: Room): Profile['status'] | undefined {
    return dmProfiles[room.id]?.status;
  }

  async function handleRoomCreated(room: Room) {
    setShowCreateRoom(false);
    await fetchRooms();
    onSelectRoom(room);
  }

  async function handleDMCreated(room: Room) {
    setShowDMModal(false);
    await fetchRooms();
    onSelectRoom(room);
  }

  return (
    <div className="h-full flex flex-col bg-surface-900 border-r border-surface-800">
      {/* Header */}
      <div className="px-4 py-4 border-b border-surface-800">
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 bg-primary-600 rounded-lg flex items-center justify-center">
            <Hash className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-white text-sm">ChatFlow</span>
        </div>
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-500" />
          <input
            type="text"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-surface-800 border border-surface-700 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-surface-500 focus:outline-none focus:border-primary-600 transition-colors"
          />
        </div>
      </div>

      {/* Room list */}
      <div className="flex-1 overflow-y-auto scrollbar-thin py-2">
        {/* Channels section */}
        <SectionHeader
          label="Channels"
          expanded={showRooms}
          onToggle={() => setShowRooms((v) => !v)}
          onAdd={() => setShowCreateRoom(true)}
        />
        {showRooms && (
          <div className="mb-2">
            {filtered(publicRooms).map((room) => (
              <RoomItem
                key={room.id}
                label={getRoomLabel(room)}
                icon={<Hash className="w-4 h-4" />}
                active={activeRoomId === room.id}
                onClick={() => onSelectRoom(room)}
              />
            ))}
            {filtered(publicRooms).length === 0 && !search && (
              <p className="text-xs text-surface-600 px-4 py-1">No channels yet</p>
            )}
          </div>
        )}

        {/* Direct Messages section */}
        <SectionHeader
          label="Direct Messages"
          expanded={showDMs}
          onToggle={() => setShowDMs((v) => !v)}
          onAdd={() => setShowDMModal(true)}
        />
        {showDMs && (
          <div className="mb-2">
            {filtered(directRooms).map((room) => (
              <RoomItem
                key={room.id}
                label={getRoomLabel(room)}
                icon={
                  <Avatar
                    username={dmProfiles[room.id]?.username ?? '?'}
                    avatarUrl={dmProfiles[room.id]?.avatar_url}
                    size="sm"
                    status={getDMStatus(room)}
                    showStatus
                  />
                }
                active={activeRoomId === room.id}
                onClick={() => onSelectRoom(room)}
              />
            ))}
            {filtered(directRooms).length === 0 && !search && (
              <p className="text-xs text-surface-600 px-4 py-1">No DMs yet</p>
            )}
          </div>
        )}
      </div>

      {/* User footer */}
      <div className="border-t border-surface-800 p-3 flex items-center gap-2">
        <button
          onClick={() => setShowProfileModal(true)}
          className="flex items-center gap-2 flex-1 min-w-0 rounded-lg p-1.5 hover:bg-surface-800 transition-colors group"
        >
          {profile && (
            <Avatar username={profile.username} avatarUrl={profile.avatar_url} size="sm" status={profile.status} showStatus />
          )}
          <div className="flex-1 min-w-0 text-left">
            <p className="text-xs font-medium text-surface-200 truncate">{profile?.username ?? user?.email}</p>
            <p className="text-xs text-surface-500 capitalize">{profile?.status ?? 'online'}</p>
          </div>
          <User className="w-3.5 h-3.5 text-surface-600 group-hover:text-surface-400 transition-colors shrink-0" />
        </button>
        <button
          onClick={signOut}
          className="p-1.5 rounded-lg text-surface-500 hover:text-red-400 hover:bg-surface-800 transition-colors"
          title="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>

      {showCreateRoom && (
        <CreateRoomModal onClose={() => setShowCreateRoom(false)} onCreated={handleRoomCreated} />
      )}
      {showDMModal && (
        <DirectMessageModal onClose={() => setShowDMModal(false)} onCreated={handleDMCreated} />
      )}
      {showProfileModal && (
        <ProfileModal onClose={() => setShowProfileModal(false)} />
      )}
    </div>
  );
}

function SectionHeader({
  label, expanded, onToggle, onAdd,
}: {
  label: string;
  expanded: boolean;
  onToggle: () => void;
  onAdd: () => void;
}) {
  return (
    <div className="flex items-center px-3 py-1 group">
      <button onClick={onToggle} className="flex items-center gap-1 flex-1 min-w-0">
        {expanded ? (
          <ChevronDown className="w-3 h-3 text-surface-500" />
        ) : (
          <ChevronRight className="w-3 h-3 text-surface-500" />
        )}
        <span className="text-xs font-semibold text-surface-500 uppercase tracking-wider">{label}</span>
      </button>
      <button
        onClick={onAdd}
        className="p-0.5 rounded text-surface-600 hover:text-surface-300 hover:bg-surface-700 transition-colors opacity-0 group-hover:opacity-100"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function RoomItem({
  label, icon, active, onClick,
}: {
  label: string;
  icon: React.ReactNode;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 px-3 py-1.5 text-sm transition-colors ${
        active
          ? 'bg-primary-600/20 text-white'
          : 'text-surface-400 hover:text-surface-200 hover:bg-surface-800'
      }`}
    >
      <span className={`shrink-0 ${active ? 'text-primary-400' : 'text-surface-500'}`}>{icon}</span>
      <span className="truncate font-medium">{label}</span>
    </button>
  );
}

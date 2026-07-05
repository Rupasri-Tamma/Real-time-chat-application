import { useEffect, useState, useRef, useCallback } from 'react';
import { Hash, Users, Menu } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Room, Message, Profile } from '../../types';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import Avatar from '../ui/Avatar';
import MembersPanel from './MembersPanel';

interface Props {
  room: Room;
  onToggleSidebar: () => void;
  sidebarOpen: boolean;
}

export default function ChatRoom({ room, onToggleSidebar, sidebarOpen }: Props) {
  const { user } = useAuth();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [dmPartner, setDmPartner] = useState<Profile | null>(null);
  const [showMembers, setShowMembers] = useState(false);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('messages')
      .select('*, profile:profiles(*)')
      .eq('room_id', room.id)
      .order('created_at', { ascending: true })
      .limit(100);
    setMessages((data ?? []) as Message[]);
    setLoading(false);
  }, [room.id]);

  useEffect(() => {
    fetchMessages();

    // Fetch DM partner for header
    if (room.is_direct && user) {
      supabase
        .from('room_members')
        .select('user_id, profiles(*)')
        .eq('room_id', room.id)
        .neq('user_id', user.id)
        .maybeSingle()
        .then(({ data }) => {
          if (data) setDmPartner(data.profiles as unknown as Profile);
        });
    } else {
      setDmPartner(null);
    }

    // Realtime subscription for new messages
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }

    const channel = supabase
      .channel(`room-${room.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${room.id}` },
        async (payload) => {
          const msg = payload.new as Message;
          // Fetch the profile for the new message
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', msg.user_id)
            .maybeSingle();
          setMessages((prev) => [...prev, { ...msg, profile: profile ?? undefined }]);

          // Browser notification for messages not from current user
          if (msg.user_id !== user?.id && document.hidden) {
            const senderName = profile?.username ?? 'Someone';
            const title = room.is_direct ? `${senderName}` : `#${room.name}`;
            if (Notification.permission === 'granted') {
              new Notification(title, {
                body: msg.content ?? 'Sent an attachment',
                icon: '/chat.svg',
              });
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'messages', filter: `room_id=eq.${room.id}` },
        (payload) => {
          setMessages((prev) => prev.filter((m) => m.id !== (payload.old as Message).id));
        }
      )
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [room.id, room.is_direct, room.name, user, fetchMessages]);

  // Request notification permission on mount
  useEffect(() => {
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  async function sendMessage(content: string, fileUrl?: string, fileName?: string, fileType?: string) {
    if (!user) return;
    await supabase.from('messages').insert({
      room_id: room.id,
      user_id: user.id,
      content: content || null,
      file_url: fileUrl || null,
      file_name: fileName || null,
      file_type: fileType || null,
    });
  }

  async function deleteMessage(messageId: string) {
    await supabase.from('messages').delete().eq('id', messageId);
  }

  const headerTitle = room.is_direct
    ? (dmPartner?.username ?? '...')
    : `# ${room.name}`;

  return (
    <div className="flex-1 flex flex-col min-h-0 min-w-0">
      {/* Header */}
      <div className="h-14 border-b border-surface-800 flex items-center px-4 gap-3 shrink-0 bg-surface-950/80 backdrop-blur">
        <button
          onClick={onToggleSidebar}
          className="p-1.5 rounded-lg text-surface-400 hover:text-white hover:bg-surface-800 transition-colors"
          title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 flex-1 min-w-0">
          {room.is_direct && dmPartner ? (
            <Avatar username={dmPartner.username} avatarUrl={dmPartner.avatar_url} size="sm" status={dmPartner.status} showStatus />
          ) : (
            <Hash className="w-4 h-4 text-surface-400 shrink-0" />
          )}
          <span className="font-semibold text-white truncate">{headerTitle}</span>
          {room.is_direct && dmPartner && (
            <span className="text-xs text-surface-500 capitalize shrink-0">{dmPartner.status}</span>
          )}
          {!room.is_direct && room.description && (
            <span className="text-xs text-surface-500 truncate hidden sm:block">— {room.description}</span>
          )}
        </div>

        {!room.is_direct && (
          <button
            onClick={() => setShowMembers((v) => !v)}
            className={`p-1.5 rounded-lg transition-colors ${showMembers ? 'text-primary-400 bg-primary-500/10' : 'text-surface-400 hover:text-white hover:bg-surface-800'}`}
            title="Members"
          >
            <Users className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 flex min-h-0">
        <div className="flex-1 flex flex-col min-h-0 min-w-0">
          <MessageList
            messages={messages}
            loading={loading}
            currentUserId={user?.id ?? ''}
            onDelete={deleteMessage}
          />
          <MessageInput onSend={sendMessage} roomId={room.id} />
        </div>

        {showMembers && !room.is_direct && (
          <MembersPanel roomId={room.id} />
        )}
      </div>
    </div>
  );
}

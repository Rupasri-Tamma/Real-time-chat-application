import { useEffect, useRef } from 'react';
import { format, isToday, isYesterday, isSameDay } from 'date-fns';
import { Trash2, Download, FileText } from 'lucide-react';
import { Message } from '../../types';
import Avatar from '../ui/Avatar';

interface Props {
  messages: Message[];
  loading: boolean;
  currentUserId: string;
  onDelete: (id: string) => void;
}

export default function MessageList({ messages, loading, currentUserId, onDelete }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-center p-8">
        <p className="text-surface-500 text-sm">No messages yet. Be the first to say something!</p>
      </div>
    );
  }

  function dateDivider(date: Date) {
    if (isToday(date)) return 'Today';
    if (isYesterday(date)) return 'Yesterday';
    return format(date, 'MMMM d, yyyy');
  }

  const groups: { date: Date; messages: Message[] }[] = [];
  for (const msg of messages) {
    const d = new Date(msg.created_at);
    const last = groups[groups.length - 1];
    if (!last || !isSameDay(last.date, d)) {
      groups.push({ date: d, messages: [msg] });
    } else {
      last.messages.push(msg);
    }
  }

  return (
    <div className="flex-1 overflow-y-auto scrollbar-thin px-4 py-2 space-y-1">
      {groups.map((group) => (
        <div key={group.date.toISOString()}>
          {/* Date divider */}
          <div className="flex items-center gap-3 my-4">
            <div className="flex-1 h-px bg-surface-800" />
            <span className="text-xs text-surface-500 shrink-0">{dateDivider(group.date)}</span>
            <div className="flex-1 h-px bg-surface-800" />
          </div>
          {group.messages.map((msg, idx) => {
            const prevMsg = idx > 0 ? group.messages[idx - 1] : null;
            const isContinuation = prevMsg?.user_id === msg.user_id &&
              new Date(msg.created_at).getTime() - new Date(prevMsg.created_at).getTime() < 5 * 60 * 1000;
            const isOwn = msg.user_id === currentUserId;

            return (
              <MessageRow
                key={msg.id}
                message={msg}
                isContinuation={isContinuation}
                isOwn={isOwn}
                onDelete={onDelete}
              />
            );
          })}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}

function MessageRow({
  message, isContinuation, isOwn, onDelete,
}: {
  message: Message;
  isContinuation: boolean;
  isOwn: boolean;
  onDelete: (id: string) => void;
}) {
  const isImage = message.file_type?.startsWith('image/');
  const time = format(new Date(message.created_at), 'h:mm a');

  return (
    <div className={`group flex items-start gap-3 px-2 py-0.5 rounded-lg hover:bg-surface-900/50 transition-colors ${isContinuation ? 'mt-0.5' : 'mt-3'}`}>
      {/* Avatar or spacer */}
      <div className="w-9 shrink-0 mt-0.5">
        {!isContinuation ? (
          <Avatar
            username={message.profile?.username ?? '?'}
            avatarUrl={message.profile?.avatar_url}
            size="md"
          />
        ) : null}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {!isContinuation && (
          <div className="flex items-baseline gap-2 mb-0.5">
            <span className="text-sm font-semibold text-white">{message.profile?.username ?? 'Unknown'}</span>
            <span className="text-xs text-surface-500">{time}</span>
          </div>
        )}

        {message.content && (
          <p className="text-sm text-surface-200 leading-relaxed break-words whitespace-pre-wrap">{message.content}</p>
        )}

        {message.file_url && (
          <div className="mt-1">
            {isImage ? (
              <a href={message.file_url} target="_blank" rel="noopener noreferrer">
                <img
                  src={message.file_url}
                  alt={message.file_name ?? 'image'}
                  className="max-w-xs max-h-64 rounded-lg object-cover border border-surface-700 hover:opacity-90 transition-opacity cursor-pointer"
                />
              </a>
            ) : (
              <a
                href={message.file_url}
                target="_blank"
                rel="noopener noreferrer"
                download={message.file_name ?? true}
                className="inline-flex items-center gap-2 bg-surface-800 border border-surface-700 rounded-lg px-3 py-2 text-sm text-surface-200 hover:text-white hover:bg-surface-700 transition-colors"
              >
                <FileText className="w-4 h-4 text-primary-400 shrink-0" />
                <span className="truncate max-w-[200px]">{message.file_name ?? 'Attachment'}</span>
                <Download className="w-3.5 h-3.5 text-surface-500 shrink-0" />
              </a>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      {isOwn && (
        <div className="opacity-0 group-hover:opacity-100 transition-opacity shrink-0 flex items-center">
          <button
            onClick={() => onDelete(message.id)}
            className="p-1 rounded text-surface-600 hover:text-red-400 hover:bg-surface-800 transition-colors"
            title="Delete message"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

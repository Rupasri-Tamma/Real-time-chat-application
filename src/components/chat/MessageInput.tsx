import { useState, KeyboardEvent, useRef, ChangeEvent } from 'react';
import { Send, Paperclip, X, FileText } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface Props {
  onSend: (content: string, fileUrl?: string, fileName?: string, fileType?: string) => Promise<void>;
  roomId: string;
}

interface PendingFile {
  file: File;
  preview?: string;
}

export default function MessageInput({ onSend, roomId }: Props) {
  const { user } = useAuth();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [pending, setPending] = useState<PendingFile | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function autoResize() {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('File must be under 5 MB');
      return;
    }
    const preview = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
    setPending({ file, preview });
    e.target.value = '';
  }

  async function handleSend() {
    if (sending || uploading) return;
    if (!text.trim() && !pending) return;
    if (!user) return;

    setSending(true);
    let fileUrl: string | undefined;
    let fileName: string | undefined;
    let fileType: string | undefined;

    if (pending) {
      setUploading(true);
      const ext = pending.file.name.split('.').pop();
      const path = `${user.id}/${roomId}/${Date.now()}.${ext}`;
      const { data, error } = await supabase.storage
        .from('chat-files')
        .upload(path, pending.file, { contentType: pending.file.type });

      if (!error && data) {
        const { data: urlData } = supabase.storage.from('chat-files').getPublicUrl(data.path);
        fileUrl = urlData.publicUrl;
        fileName = pending.file.name;
        fileType = pending.file.type;
      }
      setUploading(false);
    }

    await onSend(text.trim(), fileUrl, fileName, fileType);
    setText('');
    setPending(null);
    setSending(false);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  const isImage = pending?.file.type.startsWith('image/');

  return (
    <div className="shrink-0 px-4 pb-4 pt-2">
      {/* File preview */}
      {pending && (
        <div className="mb-2 relative inline-block">
          {isImage && pending.preview ? (
            <div className="relative">
              <img src={pending.preview} alt="preview" className="h-24 rounded-lg object-cover border border-surface-700" />
              <button
                onClick={() => setPending(null)}
                className="absolute -top-2 -right-2 w-5 h-5 bg-surface-700 hover:bg-surface-600 rounded-full flex items-center justify-center text-surface-300 transition-colors"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-surface-800 border border-surface-700 rounded-lg px-3 py-2">
              <FileText className="w-4 h-4 text-primary-400" />
              <span className="text-sm text-surface-200 max-w-[200px] truncate">{pending.file.name}</span>
              <button onClick={() => setPending(null)} className="ml-1 text-surface-500 hover:text-white transition-colors">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Input row */}
      <div className="flex items-end gap-2 bg-surface-800 border border-surface-700 rounded-xl px-3 py-2 focus-within:border-primary-600 transition-colors">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="p-1 text-surface-500 hover:text-surface-300 transition-colors shrink-0 mb-0.5"
          title="Attach file"
        >
          <Paperclip className="w-4 h-4" />
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          value={text}
          onChange={(e) => { setText(e.target.value); autoResize(); }}
          onKeyDown={handleKeyDown}
          placeholder="Send a message..."
          className="flex-1 bg-transparent text-sm text-white placeholder-surface-500 resize-none outline-none leading-relaxed min-h-[24px]"
        />

        <button
          onClick={handleSend}
          disabled={sending || (!text.trim() && !pending)}
          className={`p-1.5 rounded-lg transition-colors shrink-0 mb-0.5 ${
            text.trim() || pending
              ? 'bg-primary-600 hover:bg-primary-500 text-white'
              : 'text-surface-600 cursor-not-allowed'
          }`}
          title="Send message (Enter)"
        >
          {sending || uploading ? (
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,.pdf,.txt,.doc,.docx,.zip"
        className="hidden"
        onChange={handleFileChange}
      />

      <p className="text-xs text-surface-600 mt-1.5 px-1">Enter to send · Shift+Enter for newline · Max 5 MB attachments</p>
    </div>
  );
}

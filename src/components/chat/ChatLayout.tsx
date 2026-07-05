import { useState } from 'react';
import Sidebar from './Sidebar';
import ChatRoom from './ChatRoom';
import { Room } from '../../types';
import { MessageSquare } from 'lucide-react';

export default function ChatLayout() {
  const [activeRoom, setActiveRoom] = useState<Room | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <div className="h-full flex bg-surface-950 overflow-hidden">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-72' : 'w-0'} shrink-0 transition-all duration-200 overflow-hidden`}>
        <Sidebar
          activeRoomId={activeRoom?.id ?? null}
          onSelectRoom={(room) => {
            setActiveRoom(room);
            if (window.innerWidth < 768) setSidebarOpen(false);
          }}
        />
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0">
        {activeRoom ? (
          <ChatRoom
            room={activeRoom}
            onToggleSidebar={() => setSidebarOpen((v) => !v)}
            sidebarOpen={sidebarOpen}
          />
        ) : (
          <EmptyState onToggleSidebar={() => setSidebarOpen((v) => !v)} sidebarOpen={sidebarOpen} />
        )}
      </div>
    </div>
  );
}

function EmptyState({ onToggleSidebar, sidebarOpen }: { onToggleSidebar: () => void; sidebarOpen: boolean }) {
  return (
    <div className="flex-1 flex flex-col">
      <div className="h-14 border-b border-surface-800 flex items-center px-4 gap-3">
        <button
          onClick={onToggleSidebar}
          className="p-1.5 rounded-lg text-surface-400 hover:text-white hover:bg-surface-800 transition-colors"
          title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
      </div>
      <div className="flex-1 flex items-center justify-center text-center p-8">
        <div className="flex flex-col items-center gap-4">
          <div className="w-20 h-20 bg-surface-800 rounded-3xl flex items-center justify-center">
            <MessageSquare className="w-10 h-10 text-surface-500" />
          </div>
          <div>
            <h2 className="text-lg font-medium text-surface-200 mb-1">No conversation selected</h2>
            <p className="text-surface-500 text-sm">Choose a room or start a direct message from the sidebar</p>
          </div>
        </div>
      </div>
    </div>
  );
}

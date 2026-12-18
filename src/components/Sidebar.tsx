import React, { useEffect, useRef, useState } from 'react';
import { ActiveWorkspaceView, Conversation } from '../types';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  activeView: ActiveWorkspaceView;
  isShowingWelcome: boolean;
  searchQuery: string;
  userName: string;
  userEmail?: string;
  isSignedIn?: boolean;
  isOpenMobile: boolean;
  isCollapsedDesktop: boolean;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onSearchChange: (value: string) => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onTogglePin: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onChangeView: (view: ActiveWorkspaceView) => void;
  onCollapseDesktop: () => void;
  onCloseMobile: () => void;
  onExportWorkspace: () => void;
  onResetWorkspace: () => void;
  onSignIn?: () => void;
  onSignOut?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  conversations,
  activeConversationId,
  activeView,
  isShowingWelcome,
  searchQuery,
  userName,
  userEmail,
  isSignedIn = false,
  isOpenMobile,
  isCollapsedDesktop,
  searchInputRef,
  onSearchChange,
  onSelectConversation,
  onNewChat,
  onTogglePin,
  onDeleteConversation,
  onChangeView,
  onCollapseDesktop,
  onCloseMobile,
  onExportWorkspace,
  onResetWorkspace,
  onSignIn,
  onSignOut,
}) => {
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!profileMenuOpen) {
      setConfirmReset(false);
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileMenuOpen(false);
    };
    document.addEventListener('click', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('click', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [profileMenuOpen]);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filtered = conversations.filter((conv) => {
    if (!normalizedQuery) return true;
    const titleMatch = conv.title.toLowerCase().includes(normalizedQuery);
    const bodyMatch = conv.messages.some((m) => m.content.toLowerCase().includes(normalizedQuery));
    return titleMatch || bodyMatch;
  });

  const pinnedChats = filtered.filter((c) => c.pinned);
  const recentChats = filtered.filter((c) => !c.pinned);

  const initials =
    userName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'EL';

  const renderChatRow = (chat: Conversation, isPinned: boolean) => {
    const isActive =
      activeView === 'chat' && !isShowingWelcome && activeConversationId === chat.id;

    return (
      <div
        key={chat.id}
        className={`group relative flex items-center rounded transition-colors duration-100 ${
          isActive
            ? 'bg-surface-container text-on-surface'
            : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onSelectConversation(chat.id);
            onCloseMobile();
          }}
          className="flex-1 min-w-0 flex items-center gap-2 px-2 py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
        >
          <span
            className={`material-symbols-outlined text-[16px] shrink-0 ${
              isPinned
                ? isActive
                  ? 'text-primary'
                  : 'text-on-surface-variant'
                : 'text-current'
            }`}
            aria-hidden="true"
          >
            {isPinned ? 'push_pin' : 'chat_bubble_outline'}
          </span>
          <span className="font-body text-[14px] leading-[22px] truncate">{chat.title}</span>
        </button>

        <div className="flex items-center pr-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin(chat.id);
            }}
            aria-label={isPinned ? `Unpin ${chat.title}` : `Pin ${chat.title}`}
            title={isPinned ? 'Unpin' : 'Pin'}
            className="w-6 h-6 rounded inline-flex items-center justify-center text-on-surface-variant hover:text-primary hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              {isPinned ? 'keep_off' : 'push_pin'}
            </span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteConversation(chat.id);
            }}
            aria-label={`Delete ${chat.title}`}
            title="Delete"
            className="w-6 h-6 rounded inline-flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-surface-container-high transition-colors"
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              delete
            </span>
          </button>
        </div>
      </div>
    );
  };

  const navItems: Array<{
    view: ActiveWorkspaceView;
    label: string;
    icon: string;
    colorClass?: string;
  }> = [
    { view: 'agent', label: 'Agent Mode', icon: 'smart_toy', colorClass: 'text-secondary' },
    { view: 'projects', label: 'Projects', icon: 'folder_special', colorClass: 'text-secondary' },
    { view: 'workspace', label: 'AI Workspace', icon: 'workspaces', colorClass: 'text-primary' },
    { view: 'memory', label: 'Memory', icon: 'memory', colorClass: 'text-primary' },
    { view: 'library', label: 'Library', icon: 'collections_bookmark' },
    { view: 'settings', label: 'Settings', icon: 'settings' },
  ];

  const sidebarContent = (
    <aside
      aria-label="Workspace navigation"
      className="w-64 shrink-0 h-screen sticky top-0 bg-surface-container-lowest border-r border-outline-variant flex flex-col justify-between overflow-hidden"
    >
      <div className="flex-1 min-h-0 flex flex-col gap-4 p-4 overflow-y-auto">
        {/* Brand & Collapse */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onChangeView('chat');
              onCloseMobile();
            }}
            className="flex items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
          >
            <div className="w-8 h-8 rounded-md bg-primary-container flex items-center justify-center shrink-0">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M12 3L20 7.5V16.5L12 21L4 16.5V7.5L12 3Z"
                  stroke="#EDE0FF"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="12" r="2.5" fill="#ADC6FF" />
              </svg>
            </div>
            <span className="font-headline text-[18px] leading-[24px] font-semibold text-on-surface tracking-tight whitespace-nowrap">
              NEXUS AI
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (window.innerWidth < 1024) {
                onCloseMobile();
              } else {
                onCollapseDesktop();
              }
            }}
            aria-label="Collapse sidebar"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-100"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              left_panel_close
            </span>
          </button>
        </div>

        {/* New Chat CTA */}
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full inline-flex items-center justify-between px-4 py-2 rounded-md bg-surface-container text-on-surface border border-outline-variant hover:bg-surface-container-high focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-100 whitespace-nowrap shrink-0"
        >
          <span className="inline-flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              add
            </span>
            <span className="font-label text-[14px] leading-[20px] font-medium">New Chat</span>
          </span>
          <span className="font-mono text-[12px] leading-[16px] text-on-surface-variant">⌘K</span>
        </button>

        {/* Search Conversations */}
        <label className="block">
          <span className="sr-only">Search conversations</span>
          <div className="relative flex items-center">
            <span
              className="material-symbols-outlined text-[16px] text-on-surface-variant absolute left-2.5 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search conversations..."
              className="w-full pl-9 pr-2.5 py-1.5 rounded-md bg-surface-container-low border border-outline-variant text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary font-body text-[14px] leading-[20px] transition-colors duration-100"
            />
          </div>
        </label>

        {/* Pinned Chats */}
        {pinnedChats.length > 0 && (
          <nav aria-label="Pinned conversations" className="flex flex-col gap-1">
            <div className="px-2 flex items-center justify-between">
              <span className="font-label text-[12px] leading-[14px] font-medium text-on-surface-variant uppercase tracking-wider">
                Pinned
              </span>
            </div>
            {pinnedChats.map((chat) => renderChatRow(chat, true))}
          </nav>
        )}

        {/* Recent Conversations */}
        {recentChats.length > 0 && (
          <nav aria-label="Recent conversations" className="flex flex-col gap-1">
            <div className="px-2">
              <span className="font-label text-[12px] leading-[14px] font-medium text-on-surface-variant uppercase tracking-wider">
                Recent
              </span>
            </div>
            {recentChats.map((chat) => renderChatRow(chat, false))}
          </nav>
        )}

        {filtered.length === 0 && (
          <div className="px-2 py-3 text-xs text-on-surface-variant">
            No conversations match “{searchQuery}”.
          </div>
        )}

        {/* Workspace & Navigation */}
        <nav
          aria-label="Workspace sections"
          className="flex flex-col gap-1 pt-2 border-t border-outline-variant"
        >
          {navItems.map((item) => {
            const active = activeView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => {
                  onChangeView(item.view);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-2 px-2 py-1.5 rounded text-left transition-colors duration-100 whitespace-nowrap ${
                  active
                    ? 'bg-surface-container text-on-surface'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[16px] shrink-0 ${
                    item.colorClass || ''
                  }`}
                  aria-hidden="true"
                >
                  {item.icon}
                </span>
                <span className="font-label text-[14px] leading-[20px] font-medium">
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* User Profile Footer */}
      <div className="p-4 border-t border-outline-variant relative" ref={profileMenuRef}>
        {profileMenuOpen && (
          <div className="absolute bottom-full left-4 right-4 mb-2 p-1.5 rounded-lg bg-surface-container-high border border-outline-variant z-30 flex flex-col gap-0.5">
            {isSignedIn ? (
              <>
                {userEmail && (
                  <div className="px-2.5 py-1.5 text-[11px] font-mono text-on-surface-variant truncate border-b border-outline-variant/60 mb-0.5">
                    {userEmail}
                  </div>
                )}
                {onSignOut && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-left text-xs font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
                  >
                    <span className="material-symbols-outlined text-base text-secondary" aria-hidden="true">
                      logout
                    </span>
                    <span>Sign out</span>
                  </button>
                )}
              </>
            ) : (
              onSignIn && (
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    onSignIn();
                  }}
                  className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-left text-xs font-medium text-primary hover:bg-surface-container-highest transition-colors"
                >
                  <span className="material-symbols-outlined text-base" aria-hidden="true">
                    cloud_sync
                  </span>
                  <span>Sign in with Google</span>
                </button>
              )
            )}
            <button
              type="button"
              onClick={() => {
                setProfileMenuOpen(false);
                onExportWorkspace();
              }}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-left text-xs font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
            >
              <span className="material-symbols-outlined text-base text-secondary" aria-hidden="true">
                download
              </span>
              <span>Export Conversations</span>
            </button>
            {confirmReset ? (
              <div className="p-2 rounded-md bg-error-container/40 border border-error/40 flex flex-col gap-1.5 mt-0.5">
                <span className="text-[11px] text-on-error-container">
                  Reset local workspace to defaults?
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      setProfileMenuOpen(false);
                      onResetWorkspace();
                    }}
                    className="flex-1 px-2 py-1 rounded bg-error text-on-error text-xs font-medium"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2 py-1 text-xs text-on-surface-variant hover:text-on-surface"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-left text-xs font-medium text-error hover:bg-surface-container-highest transition-colors"
              >
                <span className="material-symbols-outlined text-base" aria-hidden="true">
                  restart_alt
                </span>
                <span>Reset Workspace Data</span>
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setProfileMenuOpen((v) => !v);
          }}
          aria-expanded={profileMenuOpen}
          className="w-full flex items-center justify-between gap-2 p-1.5 rounded-md hover:bg-surface-container transition-colors duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <span className="font-label text-[12px] font-medium">{initials}</span>
            </div>
            <div className="flex flex-col items-start min-w-0">
              <span className="font-label text-[14px] leading-[20px] font-medium text-on-surface truncate">
                {userName}
              </span>
              <span className="font-label text-[12px] leading-[14px] font-medium text-on-surface-variant">
                {isSignedIn ? 'Cloud Synced' : 'Local Workspace'}
              </span>
            </div>
          </div>
          <span className="material-symbols-outlined text-[16px] text-on-surface-variant shrink-0" aria-hidden="true">
            more_horiz
          </span>
        </button>
      </div>
    </aside>
  );

  return (
    <>
      {!isCollapsedDesktop && <div className="hidden lg:block shrink-0">{sidebarContent}</div>}

      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};

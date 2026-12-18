import React, { useState } from 'react';
import { Conversation, ProjectItem } from '../types';

interface ProjectsViewProps {
  projects: ProjectItem[];
  conversations: Conversation[];
  activeProjectId: string | null;
  onCreateProject: (name: string, description: string, systemPrompt: string) => void;
  onDeleteProject: (id: string) => void;
  onStartChatInProject: (projectId: string) => void;
  onSelectConversation: (convId: string) => void;
}

export const ProjectsView: React.FC<ProjectsViewProps> = ({
  projects,
  conversations,
  activeProjectId,
  onCreateProject,
  onDeleteProject,
  onStartChatInProject,
  onSelectConversation,
}) => {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreateProject(name.trim(), description.trim(), systemPrompt.trim());
    setName('');
    setDescription('');
    setSystemPrompt('');
    setCreating(false);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 md:px-6 py-8 flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-headline text-[28px] leading-[36px] font-semibold text-on-surface">
            Projects
          </h1>
          <p className="font-body text-[14px] leading-[22px] text-on-surface-variant mt-1">
            Organize conversations with shared technical instructions and context.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setCreating((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary font-label text-sm font-medium transition-colors whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {creating ? 'close' : 'create_new_folder'}
          </span>
          <span>{creating ? 'Cancel' : 'New Project'}</span>
        </button>
      </div>

      {creating && (
        <form
          onSubmit={handleSubmit}
          className="p-5 rounded-xl bg-surface-container border border-outline-variant flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="proj-name" className="font-label text-xs font-medium text-on-surface-variant">
              Project Name
            </label>
            <input
              id="proj-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Realtime Telemetry Pipeline"
              className="px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="proj-desc" className="font-label text-xs font-medium text-on-surface-variant">
              Description
            </label>
            <input
              id="proj-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of goals and scope"
              className="px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary text-sm"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="proj-sys" className="font-label text-xs font-medium text-on-surface-variant">
              Custom Project Instructions
            </label>
            <textarea
              id="proj-sys"
              rows={3}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="Instructions injected into every conversation started inside this project..."
              className="px-3 py-2 rounded-md bg-surface-container-low border border-outline-variant text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary text-sm resize-y"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="px-4 py-2 rounded-md text-sm font-medium text-on-surface-variant hover:bg-surface-container-high transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-md text-sm font-medium bg-primary-container text-on-primary-container hover:bg-primary hover:text-on-primary transition-colors"
            >
              Create Project
            </button>
          </div>
        </form>
      )}

      {projects.length === 0 ? (
        <div className="p-8 rounded-xl bg-surface-container border border-outline-variant text-center flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-3xl text-secondary" aria-hidden="true">
            folder_special
          </span>
          <p className="font-title text-base font-semibold text-on-surface">No projects yet</p>
          <p className="text-sm text-on-surface-variant max-w-md">
            Create a project to group related conversations and maintain consistent engineering context.
          </p>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="mt-1 px-4 py-2 rounded-md bg-surface-container-high border border-outline-variant text-sm font-medium text-on-surface hover:bg-surface-container-highest transition-colors"
          >
            Create First Project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {projects.map((proj) => {
            const linkedChats = conversations.filter((c) => c.projectId === proj.id);
            const isSelected = activeProjectId === proj.id;

            return (
              <div
                key={proj.id}
                className={`p-5 rounded-xl bg-surface-container border flex flex-col justify-between gap-4 transition-colors ${
                  isSelected ? 'border-primary' : 'border-outline-variant'
                }`}
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="material-symbols-outlined text-[20px] text-secondary shrink-0" aria-hidden="true">
                        folder_special
                      </span>
                      <h2 className="font-title text-[16px] font-semibold text-on-surface truncate">
                        {proj.name}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(proj.id)}
                      aria-label={`Delete project ${proj.name}`}
                      className="w-7 h-7 rounded-md inline-flex items-center justify-center text-on-surface-variant hover:text-error hover:bg-surface-container-high transition-colors shrink-0"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        delete
                      </span>
                    </button>
                  </div>

                  <p className="text-sm text-on-surface-variant leading-relaxed">
                    {proj.description || 'No description provided.'}
                  </p>

                  {proj.systemPrompt && (
                    <p className="font-mono text-xs text-on-surface-variant bg-surface-container-low px-3 py-2 rounded-md border border-outline-variant/60 line-clamp-2">
                      {proj.systemPrompt}
                    </p>
                  )}

                  {linkedChats.length > 0 && (
                    <div className="pt-2 flex flex-col gap-1">
                      <span className="font-label text-xs text-on-surface-variant">
                        Threads ({linkedChats.length})
                      </span>
                      {linkedChats.slice(0, 3).map((chat) => (
                        <button
                          key={chat.id}
                          type="button"
                          onClick={() => onSelectConversation(chat.id)}
                          className="flex items-center gap-2 px-2 py-1 rounded text-left text-xs text-on-surface hover:bg-surface-container-high transition-colors truncate"
                        >
                          <span className="material-symbols-outlined text-sm text-primary shrink-0" aria-hidden="true">
                            chat_bubble_outline
                          </span>
                          <span className="truncate">{chat.title}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-outline-variant/60 flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                    {linkedChats.length} {linkedChats.length === 1 ? 'chat' : 'chats'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartChatInProject(proj.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-surface-container-high border border-outline-variant text-xs font-medium text-on-surface hover:bg-surface-container-highest transition-colors whitespace-nowrap"
                  >
                    <span className="material-symbols-outlined text-sm text-primary" aria-hidden="true">
                      add
                    </span>
                    <span>New chat here</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

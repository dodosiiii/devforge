import React, { useState } from 'react';
import { Folder, FolderOpen, FileCode, Plus, ChevronDown, ChevronRight, HardDrive } from 'lucide-react';

export interface FileNode {
  name: string;
  path: string;
  kind: 'file' | 'directory';
  handle?: FileSystemFileHandle | FileSystemDirectoryHandle;
  children?: FileNode[];
}

interface FileTreeProps {
  files: FileNode[];
  activeFilePath: string | null;
  onFileSelect: (file: FileNode) => void;
  onOpenFilePicker: () => void;
  onCreateFile: (parentPath: string, name: string) => void;
  isLocalFolder: boolean;
}

export const FileTree: React.FC<FileTreeProps> = ({
  files,
  activeFilePath,
  onFileSelect,
  onOpenFilePicker,
  onCreateFile,
  isLocalFolder
}) => {
  const [expandedPaths, setExpandedPaths] = useState<Record<string, boolean>>({ '/': true });
  const [showCreateInput, setShowCreateInput] = useState<{ parentPath: string; type: 'file' | 'directory' } | null>(null);
  const [newItemName, setNewItemName] = useState('');

  const toggleExpand = (path: string) => {
    setExpandedPaths(prev => ({ ...prev, [path]: !prev[path] }));
  };

  const handleCreateSubmit = (parentPath: string) => {
    if (!newItemName.trim()) return;
    onCreateFile(parentPath, newItemName.trim());
    setNewItemName('');
    setShowCreateInput(null);
  };

  const renderTree = (nodes: FileNode[], depth = 0) => {
    return nodes.map(node => {
      const isExpanded = expandedPaths[node.path];
      const isActive = activeFilePath === node.path;

      if (node.kind === 'directory') {
        return (
          <div key={node.path} className="select-none">
            <div
              className="flex items-center justify-between px-2 py-1.5 hover:bg-white/5 cursor-pointer rounded group text-sm text-gray-300 transition-colors"
              style={{ paddingLeft: `${depth * 12 + 8}px` }}
              onClick={() => toggleExpand(node.path)}
            >
              <div className="flex items-center gap-1.5 overflow-hidden">
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4 text-gray-500 shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-gray-500 shrink-0" />
                )}
                {isExpanded ? (
                  <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" />
                ) : (
                  <Folder className="w-4 h-4 text-amber-400 shrink-0" />
                )}
                <span className="truncate">{node.name}</span>
              </div>
              
              <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1 shrink-0 transition-opacity">
                <button
                  title="Nouveau fichier"
                  className="p-0.5 hover:bg-white/10 rounded text-gray-400 hover:text-white"
                  onClick={(e) => {
                    e.stopPropagation();
                    setExpandedPaths(prev => ({ ...prev, [node.path]: true }));
                    setShowCreateInput({ parentPath: node.path, type: 'file' });
                  }}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {isExpanded && node.children && (
              <div>
                {showCreateInput?.parentPath === node.path && (
                  <div
                    className="flex items-center gap-1.5 px-2 py-1"
                    style={{ paddingLeft: `${(depth + 1) * 12 + 8}px` }}
                  >
                    <FileCode className="w-4 h-4 text-gray-500 shrink-0" />
                    <input
                      autoFocus
                      type="text"
                      value={newItemName}
                      onChange={(e) => setNewItemName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCreateSubmit(node.path);
                        if (e.key === 'Escape') setShowCreateInput(null);
                      }}
                      onBlur={() => setShowCreateInput(null)}
                      className="bg-zinc-800 text-xs text-white border border-zinc-700 rounded px-1.5 py-0.5 outline-none w-full"
                      placeholder="Nom du fichier..."
                    />
                  </div>
                )}
                {renderTree(node.children, depth + 1)}
              </div>
            )}
          </div>
        );
      } else {
        return (
          <div
            key={node.path}
            className={`flex items-center justify-between px-2 py-1.5 hover:bg-white/5 cursor-pointer rounded text-sm transition-colors ${
              isActive ? 'bg-indigo-600/30 text-white border-l-2 border-indigo-500' : 'text-gray-400 hover:text-gray-200'
            }`}
            style={{ paddingLeft: `${depth * 12 + 20}px` }}
            onClick={() => onFileSelect(node)}
          >
            <div className="flex items-center gap-2 overflow-hidden">
              <FileCode className="w-4 h-4 text-sky-400 shrink-0" />
              <span className="truncate">{node.name}</span>
            </div>
          </div>
        );
      }
    });
  };

  return (
    <div className="flex flex-col h-full bg-zinc-950/80 border-r border-zinc-800/80 select-none">
      <div className="p-3 border-b border-zinc-800/80 flex items-center justify-between bg-zinc-900/40">
        <span className="text-xs font-semibold tracking-wider text-gray-400 uppercase">Explorateur</span>
        <button
          onClick={onOpenFilePicker}
          className="flex items-center gap-1 text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-2 py-1 rounded transition-all shadow-md active:scale-95 cursor-pointer"
        >
          <HardDrive className="w-3.5 h-3.5" />
          <span>{isLocalFolder ? 'Changer de dossier' : 'Ouvrir dossier'}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2 scrollbar-thin">
        {files.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-4 text-gray-500 text-xs gap-2">
            <Folder className="w-8 h-8 text-zinc-700" />
            <p>Aucun dossier ouvert.</p>
            <p className="text-[10px] text-zinc-600">Cliquez ci-dessus pour ouvrir un dossier de votre ordinateur ou éditez l'espace virtuel.</p>
          </div>
        ) : (
          <div>
            {showCreateInput?.parentPath === '/' && (
              <div className="flex items-center gap-1.5 px-2 py-1 pl-4">
                <FileCode className="w-4 h-4 text-gray-500 shrink-0" />
                <input
                  autoFocus
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateSubmit('/');
                    if (e.key === 'Escape') setShowCreateInput(null);
                  }}
                  onBlur={() => setShowCreateInput(null)}
                  className="bg-zinc-800 text-xs text-white border border-zinc-700 rounded px-1.5 py-0.5 outline-none w-full"
                  placeholder="Nouveau fichier..."
                />
              </div>
            )}
            
            <div className="flex items-center justify-between px-2 py-1 hover:bg-white/5 cursor-pointer rounded text-xs text-zinc-500 font-semibold mb-2 group">
              <span>{isLocalFolder ? 'DOSSIER LOCAL' : 'ESPACE DE TRAVAIL VIRTUEL'}</span>
              <button
                title="Nouveau fichier racine"
                className="opacity-0 group-hover:opacity-100 p-0.5 hover:bg-white/10 rounded hover:text-zinc-300 transition-opacity"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowCreateInput({ parentPath: '/', type: 'file' });
                }}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            {renderTree(files)}
          </div>
        )}
      </div>
    </div>
  );
};

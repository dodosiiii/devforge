import React from 'react';
import MonacoEditor from '@monaco-editor/react';
import { Save, FileCode } from 'lucide-react';

interface OpenFile {
  name: string;
  path: string;
  content: string;
  isDirty: boolean;
}

interface EditorPanelProps {
  activeFile: OpenFile | null;
  onContentChange: (content: string) => void;
  onSave: () => void;
  codeVersion?: number;
}

export const EditorPanel: React.FC<EditorPanelProps> = ({
  activeFile,
  onContentChange,
  onSave,
  codeVersion = 0
}) => {
  const getLanguage = (fileName: string): string => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'html': return 'html';
      case 'css': return 'css';
      case 'js':
      case 'jsx': return 'javascript';
      case 'ts':
      case 'tsx': return 'typescript';
      case 'json': return 'json';
      case 'py': return 'python';
      case 'md': return 'markdown';
      case 'rs': return 'rust';
      case 'go': return 'go';
      case 'cpp': return 'cpp';
      case 'c': return 'c';
      case 'sh': return 'shell';
      default: return 'plaintext';
    }
  };

  const handleEditorChange = (value: string | undefined) => {
    if (value !== undefined) {
      onContentChange(value);
    }
  };

  // Keyboard shortcut Ctrl+S
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') {
      e.preventDefault();
      onSave();
    }
  };

  return (
    <div 
      className="flex flex-col h-full bg-zinc-900/60"
      onKeyDown={handleKeyDown}
    >
      {activeFile ? (
        <>
          {/* Header Tab Bar */}
          <div className="flex items-center justify-between bg-zinc-950/80 border-b border-zinc-800/80 px-4 py-2 select-none h-11">
            <div className="flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-3 py-1 rounded text-sm text-gray-200">
              <FileCode className="w-4 h-4 text-sky-400" />
              <span>{activeFile.name}</span>
              {activeFile.isDirty && (
                <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse ml-1" title="Modifications non enregistrées" />
              )}
            </div>
            
            <div className="flex items-center gap-2">
              <button
                onClick={onSave}
                disabled={!activeFile.isDirty}
                className={`flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded transition-all active:scale-95 cursor-pointer ${
                  activeFile.isDirty
                    ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-md'
                    : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                }`}
              >
                <Save className="w-3.5 h-3.5" />
                <span>Enregistrer (Ctrl+S)</span>
              </button>
            </div>
          </div>

          {/* Monaco Editor Container */}
          <div className="flex-1 w-full overflow-hidden relative">
            <MonacoEditor
              key={codeVersion + (activeFile?.path || '')}
              height="100%"
              language={getLanguage(activeFile.name)}
              theme="vs-dark"
              defaultValue={activeFile.content}
              onChange={handleEditorChange}
              options={{
                fontSize: 14,
                fontFamily: "'Fira Code', 'Courier New', Courier, monospace",
                minimap: { enabled: false },
                wordWrap: 'on',
                automaticLayout: true,
                padding: { top: 10 },
                lineNumbersMinChars: 3,
                tabSize: 2,
                cursorBlinking: 'smooth',
                cursorSmoothCaretAnimation: 'on',
                smoothScrolling: true,
                scrollbar: {
                  verticalScrollbarSize: 10,
                  horizontalScrollbarSize: 10,
                },
              }}
            />
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-gray-500 select-none bg-zinc-950/20">
          <FileCode className="w-16 h-16 text-zinc-800 mb-4 stroke-1 animate-pulse" />
          <h2 className="text-lg font-medium text-zinc-400 mb-1">Aucun fichier ouvert</h2>
          <p className="text-sm text-zinc-500 max-w-xs">
            Sélectionnez un fichier dans l'explorateur ou créez-en un nouveau pour commencer à coder.
          </p>
        </div>
      )}
    </div>
  );
};

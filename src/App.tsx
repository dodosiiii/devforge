import { useState, useEffect, useCallback } from 'react';
import { FileTree } from './components/FileTree';
import type { FileNode } from './components/FileTree';
import { EditorPanel } from './components/EditorPanel';
import { ChatPanel } from './components/ChatPanel';
import { SettingsPanel } from './components/SettingsPanel';
import { fetchNvidiaModels, streamChatCompletion, RECOMMENDED_MODELS } from './utils/nvidiaApi';
import type { ChatMessage } from './utils/nvidiaApi';
import { Settings, Terminal } from 'lucide-react';

interface OpenFile {
  name: string;
  path: string;
  content: string;
  isDirty: boolean;
  handle?: FileSystemFileHandle;
}

interface WindowWithDirectoryPicker extends Window {
  showDirectoryPicker?: () => Promise<FileSystemDirectoryHandle>;
}

type ToastType = { id: number; message: string; type?: 'error' | 'success' | 'info' };

let toastId = 0;

export default function App() {
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem('nvidia_api_key') || '');
  const [showSettings, setShowSettings] = useState<boolean>(false);
  const [apiKeyStatus, setApiKeyStatus] = useState<'empty' | 'valid' | 'invalid'>('empty');
  const [toasts, setToasts] = useState<ToastType[]>([]);

  const addToast = useCallback((message: string, type: ToastType['type'] = 'info') => {
    const id = ++toastId;
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 3000);
  }, []);

  const [models, setModels] = useState<string[]>(RECOMMENDED_MODELS.map(m => m.id));
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    const savedModel = localStorage.getItem('nvidia_selected_model');
    return RECOMMENDED_MODELS.some((model) => model.id === savedModel) ? savedModel! : RECOMMENDED_MODELS[0].id;
  });

  const [virtualFiles, setVirtualFiles] = useState<FileNode[]>([
    { name: 'index.html', path: '/index.html', kind: 'file' },
    { name: 'style.css', path: '/style.css', kind: 'file' },
    { name: 'script.js', path: '/script.js', kind: 'file' }
  ]);

  const [virtualContents, setVirtualContents] = useState<Record<string, string>>({
    '/index.html': `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <title>Demo Dodosi DevForge</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div class="card">
    <h1>Bienvenue sur Dodosi DevForge</h1>
    <p>Espace de travail virtuel. Posez des questions au Chat IA pour modifier cette page !</p>
    <button id="actionBtn">Cliquez-moi</button>
  </div>
  <script src="script.js"></script>
</body>
</html>`,
    '/style.css': `body {
  background: radial-gradient(circle at center, #111 0%, #000 100%);
  color: #fff; font-family: sans-serif;
  display: flex; justify-content: center; align-items: center;
  height: 100vh; margin: 0;
}
.card {
  background: rgba(255,255,255,0.05); backdrop-filter: blur(10px);
  border: 1px solid rgba(255,255,255,0.1); padding: 2rem;
  border-radius: 12px; text-align: center;
  box-shadow: 0 8px 32px rgba(0,0,0,0.5); max-width: 400px;
}
h1 { color: #7c3aed; margin-top: 0; }
button {
  background: #7c3aed; color: white; border: none;
  padding: 0.6rem 1.2rem; border-radius: 6px; cursor: pointer;
  font-weight: bold;
}
button:hover { transform: scale(1.05); }`,
    '/script.js': `document.getElementById('actionBtn')?.addEventListener('click', () => {
  alert('Dodosi DevForge est en train de coder !');
});`
  });

  const [dirHandle, setDirHandle] = useState<FileSystemDirectoryHandle | null>(null);
  const [fileTree, setFileTree] = useState<FileNode[]>([]);
  const [activeFile, setActiveFile] = useState<OpenFile | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatLoading, setIsChatLoading] = useState<boolean>(false);
  const [abortController, setAbortController] = useState<AbortController | null>(null);
  const [codeApplyCount, setCodeApplyCount] = useState(0);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 's') {
        e.preventDefault();
        setShowSettings(prev => !prev);
      }
      if (e.key === 'Escape') {
        setShowSettings(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    if (!dirHandle) setFileTree(virtualFiles);
  }, [dirHandle, virtualFiles]);

  useEffect(() => {
    if (!apiKey) { setApiKeyStatus('empty'); return; }
    const testKey = async () => {
      try {
        const fetched = await fetchNvidiaModels(apiKey);
        if (fetched && fetched.length > 0) {
          setModels(fetched);
          setApiKeyStatus('valid');
          if (!fetched.includes(selectedModel)) {
            const defaultModel = fetched.includes('mistralai/codestral-22b')
              ? 'mistralai/codestral-22b' : fetched[0];
            setSelectedModel(defaultModel);
            localStorage.setItem('nvidia_selected_model', defaultModel);
          }
        }
      } catch {
        setApiKeyStatus('invalid');
      }
    };
    testKey();
  }, [apiKey, selectedModel]);

  const handleApiKeyChange = (val: string) => {
    setApiKey(val);
    localStorage.setItem('nvidia_api_key', val);
  };

  const handleModelChange = (model: string) => {
    setSelectedModel(model);
    localStorage.setItem('nvidia_selected_model', model);
  };

  const refreshModelsList = async () => {
    if (!apiKey) return;
    setApiKeyStatus('empty');
    try {
      const fetched = await fetchNvidiaModels(apiKey);
      if (fetched && fetched.length > 0) {
        setModels(fetched);
        setApiKeyStatus('valid');
        addToast('Modèles mis à jour', 'success');
      }
    } catch {
      setApiKeyStatus('invalid');
      addToast('Impossible de rafraîchir les modèles', 'error');
    }
  };

  const getFilesRecursively = async (dh: FileSystemDirectoryHandle, cp = ''): Promise<FileNode[]> => {
    const nodes: FileNode[] = [];
    for await (const entry of dh.values()) {
      const np = cp === '' ? `/${entry.name}` : `${cp}/${entry.name}`;
      if (entry.kind === 'directory') {
        const children = await getFilesRecursively(entry as FileSystemDirectoryHandle, np);
        nodes.push({ name: entry.name, path: np, kind: 'directory', handle: entry, children });
      } else {
        nodes.push({ name: entry.name, path: np, kind: 'file', handle: entry });
      }
    }
    return nodes.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'directory' ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  };

  const handleOpenFolder = async () => {
    try {
      const dw = window as WindowWithDirectoryPicker;
      if (!dw.showDirectoryPicker) {
        addToast('Votre navigateur ne supporte pas l\'accès direct aux dossiers.', 'error');
        return;
      }
      const handle = await dw.showDirectoryPicker();
      setDirHandle(handle);
      const nodes = await getFilesRecursively(handle);
      setFileTree(nodes);
      setActiveFile(null);
      addToast('Dossier ouvert avec succès', 'success');
    } catch (e) {
      if ((e as DOMException)?.name !== 'AbortError') {
        console.error("Erreur d'ouverture de dossier:", e);
      }
    }
  };

  const handleFileSelect = async (node: FileNode) => {
    if (node.kind === 'directory') return;
    try {
      let content = '';
      if (dirHandle && node.handle) {
        const file = await (node.handle as FileSystemFileHandle).getFile();
        content = await file.text();
      } else {
        content = virtualContents[node.path] || '';
      }
      setActiveFile({ name: node.name, path: node.path, content, isDirty: false, handle: dirHandle ? (node.handle as FileSystemFileHandle) : undefined });
    } catch {
      addToast('Impossible de lire ce fichier.', 'error');
    }
  };

  const handleContentChange = (newContent: string) => {
    if (!activeFile) return;
    setActiveFile(prev => prev ? { ...prev, content: newContent, isDirty: true } : null);
  };

  const handleSaveActiveFile = async () => {
    if (!activeFile) return;
    try {
      if (dirHandle && activeFile.handle) {
        const writable = await activeFile.handle.createWritable();
        await writable.write(activeFile.content);
        await writable.close();
      } else {
        setVirtualContents(prev => ({ ...prev, [activeFile.path]: activeFile.content }));
      }
      setActiveFile(prev => prev ? { ...prev, isDirty: false } : null);
      addToast('Fichier enregistré', 'success');
    } catch {
      addToast('Erreur de sauvegarde. Vérifiez les permissions.', 'error');
    }
  };

  const handleCreateFile = async (parentPath: string, name: string) => {
    const cleanPath = parentPath === '/' ? `/${name}` : `${parentPath}/${name}`;
    try {
      if (dirHandle) {
        let ph: FileSystemDirectoryHandle = dirHandle;
        if (parentPath !== '/') {
          for (const part of parentPath.split('/').filter(Boolean)) {
            ph = await ph.getDirectoryHandle(part);
          }
        }
        const fh = await ph.getFileHandle(name, { create: true });
        const w = await fh.createWritable();
        await w.write(''); await w.close();
        setFileTree(await getFilesRecursively(dirHandle));
        setActiveFile({ name, path: cleanPath, content: '', isDirty: false, handle: fh });
      } else {
        const nf: FileNode = { name, path: cleanPath, kind: 'file' };
        const addTree = (list: FileNode[]): FileNode[] => {
          if (parentPath === '/') return [...list, nf].sort((a, b) => a.kind !== b.kind ? (a.kind === 'directory' ? -1 : 1) : a.name.localeCompare(b.name));
          return list.map(item => {
            if (item.kind === 'directory' && item.path === parentPath) return { ...item, children: [...(item.children || []), nf].sort((a, b) => a.kind !== b.kind ? (a.kind === 'directory' ? -1 : 1) : a.name.localeCompare(b.name)) };
            if (item.children) return { ...item, children: addTree(item.children) };
            return item;
          });
        };
        setVirtualFiles(prev => addTree(prev));
        setVirtualContents(prev => ({ ...prev, [cleanPath]: '' }));
        setActiveFile({ name, path: cleanPath, content: '', isDirty: false });
      }
    } catch {
      addToast('Impossible de créer le fichier.', 'error');
    }
  };

  const handleStopGeneration = () => {
    if (abortController) {
      abortController.abort();
      setAbortController(null);
      setIsChatLoading(false);
      addToast('Génération arrêtée', 'info');
    }
  };

  const handleSendMessage = async (text: string, includeContext: boolean) => {
    if (!apiKey) {
      setShowSettings(true);
      addToast('Veuillez configurer votre clé API', 'error');
      return;
    }

    const newMsg: ChatMessage = { role: 'user', content: text };
    const updated = [...chatMessages, newMsg];
    setChatMessages(updated);
    setIsChatLoading(true);

    const controller = new AbortController();
    setAbortController(controller);

    try {
      const lineNumContent = activeFile
        ? activeFile.content.split('\n').map((l, i) => `${String(i + 1).padStart(3, ' ')}| ${l}`).join('\n')
        : '';

      const systemPrompt = `Tu es Dodosi DevForge, un expert IA en ingénierie logicielle.

Quand tu écris du code, entoure-le de \`\`\` (fences) avec le langage.
Tu peux indiquer le fichier avec FILE: avant le bloc.
Sois concis et va droit au but.`;

      const promptMessages: ChatMessage[] = [{ role: 'system', content: systemPrompt }];

      if (includeContext && activeFile) {
        promptMessages.push({
          role: 'system',
          content: `Contenu actuel de ${activeFile.path} avec numéros de ligne :\n\`\`\`\n${lineNumContent}\n\`\`\``
        });
      }

      promptMessages.push(...updated);

      const idx = updated.length;
      setChatMessages(prev => [...prev, { role: 'assistant', content: '' }]);

      const onChunk = (chunk: string) => {
        setChatMessages(prev => {
          const next = [...prev];
          if (next[idx]) next[idx].content += chunk;
          return next;
        });
      };

      await streamChatCompletion(apiKey, selectedModel, promptMessages, onChunk, controller.signal);
    } catch (err: unknown) {
      if ((err as Error)?.name === 'AbortError') return;
      console.error("Erreur de streaming:", err);
      setChatMessages(prev => [
        ...prev,
        { role: 'assistant', content: `Erreur API : ${err instanceof Error ? err.message : String(err)}\n\nVérifiez votre clé API et le modèle sélectionné.` }
      ]);
    } finally {
      setIsChatLoading(false);
      setAbortController(null);
    }
  };

  const handleClearChat = () => {
    if (isChatLoading) return;
    if (chatMessages.length === 0) return;
    setChatMessages([]);
    addToast('Conversation effacée', 'info');
  };

  const handleApplyCode = (code: string) => {
    if (!activeFile) {
      addToast("Ouvrez d'abord un fichier dans l'éditeur", 'error');
      return;
    }
    handleContentChange(code);
    addToast(`Code appliqué dans ${activeFile.name}`, 'success');
    setCodeApplyCount(prev => prev + 1);
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-zinc-950 text-gray-200 overflow-hidden font-sans antialiased">

      {/* Toasts */}
      {toasts.length > 0 && (
        <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 pointer-events-none">
          {toasts.map(t => (
            <div key={t.id} className={`pointer-events-auto px-4 py-2 rounded-lg shadow-xl text-xs font-medium animate-fadeIn ${
              t.type === 'error' ? 'bg-red-900/90 text-red-200 border border-red-800/50' :
              t.type === 'success' ? 'bg-emerald-900/90 text-emerald-200 border border-emerald-800/50' :
              'bg-zinc-800/90 text-zinc-200 border border-zinc-700/50'
            }`}>
              {t.message}
            </div>
          ))}
        </div>
      )}

      {/* Header */}
      <header className="flex items-center justify-between px-5 h-11 border-b border-zinc-800/80 bg-zinc-950/70 backdrop-blur-md select-none shrink-0 z-10">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-indigo-400" />
          <span className="font-bold text-sm tracking-tight text-white">Dodosi DevForge</span>
          <span className="text-[10px] text-zinc-600 font-medium border-l border-zinc-800 pl-2 leading-none">v0.0.1</span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-2 py-1 bg-zinc-900/60 border border-zinc-800/60 rounded-md text-[11px]">
            <span className={`w-1.5 h-1.5 rounded-full ${
              apiKeyStatus === 'valid' ? 'bg-emerald-500' :
              apiKeyStatus === 'invalid' ? 'bg-red-500' :
              'bg-zinc-600'
            }`} />
            <span className="text-zinc-400 font-mono truncate max-w-[100px]">
              {apiKeyStatus === 'valid' ? selectedModel.split('/').pop() :
               apiKeyStatus === 'invalid' ? 'Clé invalide' :
               'Aucune clé'}
            </span>
          </div>

          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-1.5 rounded-md transition-all cursor-pointer ${
              showSettings ? 'bg-zinc-800 text-zinc-200' : 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900'
            }`}
            title="Paramètres (Ctrl+Shift+S)"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Settings */}
      {showSettings && (
        <SettingsPanel
          apiKey={apiKey}
          onApiKeyChange={handleApiKeyChange}
          apiKeyStatus={apiKeyStatus}
          models={models}
          selectedModel={selectedModel}
          onModelChange={handleModelChange}
          onRefreshModels={refreshModelsList}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Main */}
      <main className="flex-1 flex overflow-hidden relative">
        <section className="w-240px shrink-0 h-full">
          <FileTree
            files={fileTree}
            activeFilePath={activeFile ? activeFile.path : null}
            onFileSelect={handleFileSelect}
            onOpenFilePicker={handleOpenFolder}
            onCreateFile={handleCreateFile}
            isLocalFolder={!!dirHandle}
          />
        </section>

        <section className="flex-1 h-full border-r border-zinc-800/80">
          <EditorPanel
            activeFile={activeFile}
            onContentChange={handleContentChange}
            onSave={handleSaveActiveFile}
            codeVersion={codeApplyCount}
          />
        </section>

        <section className="w-400px shrink-0 h-full">
          <ChatPanel
            messages={chatMessages}
            onSendMessage={handleSendMessage}
            onStopGeneration={handleStopGeneration}
            isLoading={isChatLoading}
            models={models}
            selectedModel={selectedModel}
            onModelChange={handleModelChange}
            onRefreshModels={refreshModelsList}
            hasActiveFile={!!activeFile}
            activeFileName={activeFile ? activeFile.name : null}
            onApplyCode={handleApplyCode}
            onClearChat={handleClearChat}
          />
        </section>
      </main>

      {/* Status Bar */}
      <footer className="h-6 bg-zinc-950 border-t border-zinc-900 px-4 flex items-center justify-between text-[10px] text-zinc-500 select-none shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <span className={`w-1.5 h-1.5 rounded-full ${dirHandle ? 'bg-indigo-500 animate-pulse' : 'bg-amber-500'}`} />
            <span>{dirHandle ? 'Mode: Dossier Local' : 'Mode: Virtuel'}</span>
          </div>
          {activeFile && (
            <div className="border-l border-zinc-800 pl-3 flex items-center gap-1">
              <span className="text-zinc-600">Fichier:</span>
              <span className="text-zinc-400 font-mono">{activeFile.path}</span>
              {activeFile.isDirty && <span className="text-indigo-400 font-semibold">Modifié</span>}
            </div>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span>{models.length} modèles disponibles</span>
          <span className="text-zinc-700">|</span>
          <span>Dodosi DevForge v0.0.1</span>
        </div>
      </footer>
    </div>
  );
}

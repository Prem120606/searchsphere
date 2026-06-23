'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search, FileText, Image as ImageIcon, Video, Music,
  Archive, Folder, Clock, Activity, Mic, ChevronRight,
  MoreVertical, X, Plus, Trash2, Eye, Copy, FolderOpen,
  Tag, Hash, BarChart2, RefreshCw, Zap, Shield, Star,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { twMerge } from 'tailwind-merge';
import { Button, Badge, Card, CardContent, ScrollArea } from '@/components/ui/index';

// ─── Types ────────────────────────────────────────────────────────────────────
interface FileRecord {
  id: number; name: string; path: string; extension: string;
  type: string; size: number; last_modified: number;
  content: string | null; ocr_text: string | null;
  tags: string | null; hash: string | null;
  category: string | null; indexed_at: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────
const CATEGORIES = [
  { id: '', name: 'All Files', icon: Search, color: 'text-white/40' },
  { id: 'document', name: 'Documents', icon: FileText, color: 'text-blue-400' },
  { id: 'image', name: 'Images', icon: ImageIcon, color: 'text-purple-400' },
  { id: 'video', name: 'Videos', icon: Video, color: 'text-red-400' },
  { id: 'audio', name: 'Audio', icon: Music, color: 'text-green-400' },
  { id: 'archive', name: 'Archives', icon: Archive, color: 'text-yellow-400' },
];

const SEARCH_MODES = ['All', 'Documents', 'Images', 'PDFs', 'OCR', 'Archives'];

const MODE_TYPE_MAP: Record<string, string> = {
  Documents: 'document', Images: 'image', PDFs: 'document',
  OCR: 'image', Archives: 'archive', All: '',
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatSize(bytes: number): string {
  if (!bytes) return '0 B';
  const k = 1024, sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function getFileIcon(type: string) {
  switch (type) {
    case 'image': return { Icon: ImageIcon, bg: 'bg-purple-500/10', color: 'text-purple-400' };
    case 'video': return { Icon: Video, bg: 'bg-red-500/10', color: 'text-red-400' };
    case 'audio': return { Icon: Music, bg: 'bg-green-500/10', color: 'text-green-400' };
    case 'archive': return { Icon: Archive, bg: 'bg-yellow-500/10', color: 'text-yellow-400' };
    default: return { Icon: FileText, bg: 'bg-blue-500/10', color: 'text-blue-400' };
  }
}

function highlightText(text: string, query: string): string {
  if (!query || !text) return text || '';
  const terms = query.split(/\s+/).filter(Boolean);
  let result = text;
  terms.forEach((t) => {
    const re = new RegExp(`(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    result = result.replace(re, '<mark>$1</mark>');
  });
  return result;
}

function getMatchBadge(file: FileRecord, query: string) {
  if (!query) return null;
  const q = query.toLowerCase();
  if (file.name.toLowerCase().includes(q.split(' ')[0]))
    return { label: 'Name', cls: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' };
  if (file.ocr_text?.toLowerCase().includes(q.split(' ')[0]))
    return { label: 'OCR', cls: 'bg-[#00D9FF]/10 text-[#00D9FF] border-[#00D9FF]/20' };
  return { label: 'Content', cls: 'bg-blue-500/10 text-blue-400 border-blue-500/20' };
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function SearchSphere() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedFile, setSelectedFile] = useState<FileRecord | null>(null);
  const [activeCategory, setActiveCategory] = useState('');
  const [searchMode, setSearchMode] = useState('All');
  const [isRecording, setIsRecording] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const micTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Keyboard shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setSelectedFile(null);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const effectiveType = activeCategory || MODE_TYPE_MAP[searchMode] || '';

  const { data: files = [], isLoading } = useQuery<FileRecord[]>({
    queryKey: ['files', debouncedSearch, effectiveType],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (debouncedSearch) params.append('q', debouncedSearch);
      if (effectiveType) params.append('type', effectiveType);
      const res = await fetch(`/api/files?${params}`);
      return res.json();
    },
  });

  const { data: statsData } = useQuery({
    queryKey: ['stats'],
    queryFn: async () => {
      const res = await fetch('/api/stats');
      return res.json();
    },
  });

  const { data: dupeData } = useQuery({
    queryKey: ['duplicates'],
    queryFn: async () => {
      const res = await fetch('/api/duplicates');
      return res.json();
    },
  });

  // Voice search simulation
  const toggleMic = () => {
    if (isRecording) {
      setIsRecording(false);
      if (micTimerRef.current) clearTimeout(micTimerRef.current);
      return;
    }
    setIsRecording(true);
    micTimerRef.current = setTimeout(() => {
      setIsRecording(false);
      setSearch('flutter sdk screenshot');
      inputRef.current?.focus();
    }, 2200);
  };

  const isSearchActive = debouncedSearch.length > 0 || activeCategory !== '';

  return (
    <div className="h-screen bg-[#0B0F17] text-white font-sans overflow-hidden flex flex-col">
      {/* Ambient bg */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-32 -left-32 w-96 h-96 bg-[#00D9FF]/8 blur-[120px] rounded-full" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 bg-purple-600/8 blur-[120px] rounded-full" />
      </div>

      <div className="relative flex flex-1 overflow-hidden">
        {/* ── Sidebar ─────────────────────────────────────────────────── */}
        <aside className="w-56 flex flex-col border-r border-white/5 bg-black/20 backdrop-blur-xl shrink-0">
          {/* Logo */}
          <div className="p-5 border-b border-white/5">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 bg-gradient-to-br from-[#00D9FF] to-blue-600 rounded-lg flex items-center justify-center shadow-lg shadow-[#00D9FF]/20">
                <Search size={14} className="text-white" />
              </div>
              <span className="font-bold text-base tracking-tight">SearchSphere</span>
            </div>
            <p className="text-[10px] text-white/25 mt-1 tracking-widest uppercase">File Intelligence</p>
          </div>

          {/* Nav */}
          <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
            <p className="text-[9px] uppercase font-bold text-white/25 tracking-widest px-2 py-2">Library</p>
            {CATEGORIES.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => { setActiveCategory(cat.id); setSelectedFile(null); }}
                  className={twMerge(
                    'w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm transition-all',
                    active
                      ? 'bg-[#00D9FF]/10 text-[#00D9FF] border border-[#00D9FF]/15'
                      : 'hover:bg-white/4 text-white/50 hover:text-white/80 border border-transparent'
                  )}
                >
                  <cat.icon size={15} className={active ? 'text-[#00D9FF]' : cat.color} />
                  <span className="flex-1 text-left text-xs">{cat.name}</span>
                  <span className="text-[10px] opacity-35 font-mono">
                    {cat.id === '' ? statsData?.stats?.total_files || 0
                      : cat.id === 'document' ? statsData?.stats?.doc_count || 0
                      : cat.id === 'image' ? statsData?.stats?.ima_count || 0
                      : cat.id === 'archive' ? statsData?.stats?.arc_count || 0
                      : 0}
                  </span>
                </button>
              );
            })}

            <div className="pt-4">
              <p className="text-[9px] uppercase font-bold text-white/25 tracking-widest px-2 py-2">Tools</p>
              <a href="/godmode" className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white/50 hover:text-white/80 hover:bg-gradient-to-r hover:from-[#00D9FF]/10 hover:to-blue-600/10 transition-all border hover:border-[#00D9FF]/20 border-transparent group">
                <Zap size={14} className="text-[#00D9FF]/60 group-hover:text-[#00D9FF] transition-colors" />
                <span className="flex-1 text-left group-hover:text-[#00D9FF] font-medium">God Mode</span>
                <span className="text-[9px] opacity-40">⚡</span>
              </a>
              <button className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white/50 hover:text-white/80 hover:bg-white/4 transition-all border border-transparent">
                <Trash2 size={14} className="text-red-400/60" />
                <span className="flex-1 text-left">Duplicate Finder</span>
                {dupeData?.duplicates?.length > 0 && (
                  <span className="w-4 h-4 rounded-full bg-red-500/20 text-red-400 text-[9px] flex items-center justify-center">
                    {dupeData.duplicates.length}
                  </span>
                )}
              </button>
              <button className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white/50 hover:text-white/80 hover:bg-white/4 transition-all border border-transparent">
                <BarChart2 size={14} className="text-green-400/60" />
                <span>Folder Analytics</span>
              </button>
              <button className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-white/50 hover:text-white/80 hover:bg-white/4 transition-all border border-transparent">
                <Tag size={14} className="text-yellow-400/60" />
                <span>Smart Categories</span>
              </button>
            </div>
          </nav>

          {/* Index status */}
          <div className="p-4 border-t border-white/5 space-y-3">
            {dupeData?.duplicates?.length > 0 && (
              <div className="p-2.5 rounded-xl bg-red-500/5 border border-red-500/10">
                <div className="flex items-center gap-1.5 text-red-400 mb-0.5">
                  <Trash2 size={11} />
                  <span className="text-[10px] font-bold">Duplicates Found</span>
                </div>
                <p className="text-[10px] text-white/40">Save {formatSize(dupeData.spaceSaved)}</p>
              </div>
            )}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[9px] uppercase text-white/25 tracking-widest">Storage</span>
                <span className="text-[10px] text-[#00D9FF]/60 font-mono">
                  {formatSize(statsData?.stats?.total_size || 0)}
                </span>
              </div>
              <div className="h-0.5 w-full bg-white/5 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: '72%' }}
                  transition={{ duration: 1.2, ease: 'easeOut' }}
                  className="h-full bg-gradient-to-r from-[#00D9FF] to-blue-500 rounded-full"
                />
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              <span className="text-[10px] text-white/30">
                {statsData?.stats?.total_files || 0} files indexed
              </span>
            </div>
          </div>
        </aside>

        {/* ── Main ────────────────────────────────────────────────────── */}
        <main className="flex-1 flex flex-col overflow-hidden">
          {/* Search bar */}
          <div className="px-6 pt-6 pb-3 shrink-0">
            <div className="relative group">
              <div className="absolute inset-0 bg-[#00D9FF]/15 blur-2xl rounded-full opacity-0 group-focus-within:opacity-100 transition-opacity duration-500" />
              <div className="relative flex items-center bg-[#141A24]/70 backdrop-blur-2xl border border-white/8 rounded-2xl px-5 gap-3 shadow-2xl focus-within:border-[#00D9FF]/40 transition-all duration-200"
                style={{ height: '72px' }}>

                <Search size={20} className="text-white/30 shrink-0" />

                <input
                  ref={inputRef}
                  type="text"
                  placeholder="Search anything — files, content, OCR text..."
                  className="flex-1 bg-transparent border-none outline-none text-base placeholder:text-white/20 text-white"
                  value={search}
                  onChange={(e) => { setSearch(e.target.value); setShowSuggestions(true); }}
                  onFocus={() => setShowSuggestions(true)}
                  onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                />

                {search && (
                  <button onClick={() => { setSearch(''); setDebouncedSearch(''); }}
                    className="p-1.5 hover:bg-white/5 rounded-lg text-white/30 hover:text-white/60 transition-colors">
                    <X size={16} />
                  </button>
                )}

                <div className="w-px h-8 bg-white/8" />

                <button
                  onClick={toggleMic}
                  className={twMerge(
                    'p-2.5 rounded-xl transition-all',
                    isRecording
                      ? 'bg-red-500/15 text-red-400 border border-red-500/30 animate-pulse'
                      : 'hover:bg-white/5 text-white/30 hover:text-white/60'
                  )}
                  title="Voice search"
                >
                  <Mic size={18} />
                </button>

                <kbd className="text-[11px] text-white/15 bg-white/4 px-2 py-1 rounded-md border border-white/8 font-mono hidden sm:block">
                  ⌘K
                </kbd>
              </div>

              {/* Suggestions dropdown */}
              <AnimatePresence>
                {showSuggestions && !search && statsData?.recent?.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="absolute top-full mt-2 left-0 right-0 bg-[#141A24] border border-white/8 rounded-2xl p-2 z-50 shadow-2xl"
                  >
                    <p className="text-[10px] text-white/25 uppercase tracking-widest px-3 py-1.5">Recent searches</p>
                    {statsData.recent.map((q: string, i: number) => (
                      <button key={i} onMouseDown={() => { setSearch(q); setShowSuggestions(false); }}
                        className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-white/5 text-sm text-white/50 hover:text-white transition-all">
                        <Clock size={14} className="text-white/20" />
                        {q}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Search modes */}
            <div className="flex gap-1.5 mt-3 overflow-x-auto pb-1">
              {SEARCH_MODES.map((mode) => (
                <button
                  key={mode}
                  onClick={() => setSearchMode(mode)}
                  className={twMerge(
                    'px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-all border',
                    searchMode === mode
                      ? 'bg-[#00D9FF]/10 text-[#00D9FF] border-[#00D9FF]/25'
                      : 'bg-white/3 text-white/40 border-white/5 hover:text-white/70 hover:bg-white/5'
                  )}
                >
                  {mode}
                </button>
              ))}
              <div className="ml-auto flex items-center gap-2 shrink-0">
                <button
                  onClick={() => queryClient.invalidateQueries()}
                  className="p-1.5 rounded-lg text-white/25 hover:text-white/60 hover:bg-white/5 transition-all"
                  title="Refresh index"
                >
                  <RefreshCw size={14} />
                </button>
                <span className="text-[11px] text-white/20 font-mono">
                  {isLoading ? 'searching...' : isSearchActive ? `${files.length} results` : ''}
                </span>
              </div>
            </div>
          </div>

          {/* Body: results + preview */}
          <div className="flex flex-1 overflow-hidden gap-0">
            {/* Results list */}
            <ScrollArea className="flex-1 overflow-y-auto px-6 pb-6">
              {!isSearchActive ? (
                // ── Home state ──
                <div className="space-y-6 pt-2">
                  {/* Stat cards */}
                  <div className="grid grid-cols-4 gap-3">
                    {[
                      { label: 'Documents', count: statsData?.stats?.doc_count || 0, Icon: FileText, color: '#3b82f6' },
                      { label: 'Images', count: statsData?.stats?.ima_count || 0, Icon: ImageIcon, color: '#a855f7' },
                      { label: 'Archives', count: statsData?.stats?.arc_count || 0, Icon: Archive, color: '#f59e0b' },
                      { label: 'Duplicates', count: dupeData?.duplicates?.length || 0, Icon: Trash2, color: '#ef4444' },
                    ].map(({ label, count, Icon, color }) => (
                      <Card key={label} className="bg-white/2 border-white/5 hover:border-white/10 transition-all cursor-pointer group">
                        <CardContent className="p-4">
                          <Icon size={18} style={{ color }} className="mb-3 opacity-80" />
                          <div className="text-xl font-bold font-mono" style={{ color }}>{count}</div>
                          <div className="text-[11px] text-white/35 mt-0.5">{label}</div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>

                  {/* Recent & system health */}
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <h3 className="text-[11px] uppercase tracking-widest text-white/30 font-semibold mb-3">Recent Searches</h3>
                      <div className="space-y-1.5">
                        {(statsData?.recent || []).slice(0, 5).map((q: string, i: number) => (
                          <button key={i} onClick={() => setSearch(q)}
                            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-white/2 hover:bg-white/5 border border-white/4 hover:border-white/8 text-sm text-white/50 hover:text-white transition-all group">
                            <Clock size={13} className="text-white/20 group-hover:text-[#00D9FF] transition-colors" />
                            <span className="text-xs">{q}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h3 className="text-[11px] uppercase tracking-widest text-white/30 font-semibold mb-3">System Health</h3>
                      <Card className="bg-white/2 border-white/5">
                        <CardContent className="p-4 space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Zap size={15} className="text-[#00D9FF]" />
                              <span className="text-sm font-medium">Indexing Engine</span>
                            </div>
                            <Badge className="bg-green-500/10 text-green-400 border border-green-500/20 text-[10px]">
                              Active
                            </Badge>
                          </div>
                          <div className="text-[10px] text-white/30 space-y-0.5">
                            <div>Last scan: <span className="text-white/50">2 minutes ago</span></div>
                            <div>Files indexed: <span className="text-[#00D9FF]">{statsData?.stats?.total_files || 0}</span></div>
                          </div>
                          <div>
                            <p className="text-[9px] text-white/25 uppercase tracking-wider mb-2">Scan velocity</p>
                            <div className="flex items-end gap-1 h-10">
                              {[0.4,0.7,0.5,0.9,0.6,0.8,0.4,0.7,0.9,0.5,0.8,0.6].map((h, i) => (
                                <motion.div key={i}
                                  initial={{ height: 0 }}
                                  animate={{ height: `${h * 100}%` }}
                                  transition={{ delay: i * 0.04 }}
                                  className="flex-1 rounded-t-sm"
                                  style={{ background: 'rgba(0,217,255,0.25)' }}
                                />
                              ))}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  </div>

                  {/* Quick access - all files */}
                  <div>
                    <h3 className="text-[11px] uppercase tracking-widest text-white/30 font-semibold mb-3">Recently Modified</h3>
                    <div className="space-y-2">
                      {files.slice(0, 5).map((file) => <FileRow key={file.id} file={file} query="" selected={selectedFile?.id === file.id} onSelect={setSelectedFile} />)}
                    </div>
                  </div>
                </div>
              ) : isLoading ? (
                <div className="space-y-3 pt-2">
                  {[1,2,3,4].map(i => (
                    <div key={i} className="h-20 bg-white/3 rounded-2xl animate-pulse" />
                  ))}
                </div>
              ) : files.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 gap-3 text-white/25">
                  <Search size={32} />
                  <p className="text-sm">No results for "{debouncedSearch}"</p>
                  <p className="text-xs">Try different keywords or check spelling</p>
                </div>
              ) : (
                <div className="space-y-2 pt-2">
                  {files.map((file) => (
                    <FileRow key={file.id} file={file} query={debouncedSearch} selected={selectedFile?.id === file.id} onSelect={setSelectedFile} />
                  ))}
                </div>
              )}
            </ScrollArea>

            {/* Preview panel */}
            <AnimatePresence>
              {selectedFile && (
                <motion.div
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: 300, opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                  className="shrink-0 border-l border-white/5 bg-[#0d1220]/80 backdrop-blur-2xl overflow-hidden"
                >
                  <PreviewPanel file={selectedFile} onClose={() => setSelectedFile(null)} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}

// ─── File Row Component ───────────────────────────────────────────────────────
function FileRow({ file, query, selected, onSelect }: {
  file: FileRecord; query: string; selected: boolean; onSelect: (f: FileRecord) => void;
}) {
  const { Icon, bg, color } = getFileIcon(file.type);
  const badge = getMatchBadge(file, query);
  const snippet = file.ocr_text || file.content || '';

  return (
    <motion.div
      layout
      onClick={() => onSelect(file)}
      className={twMerge(
        'group flex items-center gap-3 p-3.5 rounded-2xl border cursor-pointer transition-all',
        selected
          ? 'border-[#00D9FF]/40 bg-[#00D9FF]/5'
          : 'border-white/5 bg-white/2 hover:border-white/12 hover:bg-white/4'
      )}
    >
      {/* Icon */}
      <div className={twMerge('w-11 h-11 rounded-xl flex items-center justify-center shrink-0', bg)}>
        <Icon size={20} className={color} />
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <h3
            className="font-semibold text-sm truncate text-white/90"
            dangerouslySetInnerHTML={{ __html: highlightText(file.name, query) }}
          />
          {badge && (
            <span className={twMerge('text-[9px] px-2 py-0.5 rounded-md border shrink-0 font-mono', badge.cls)}>
              {badge.label}
            </span>
          )}
        </div>
        <p className="text-[11px] text-white/35 font-mono truncate mb-1">
          {file.path}
        </p>
        {snippet && (
          <p
            className="text-[11px] text-white/40 truncate"
            dangerouslySetInnerHTML={{ __html: highlightText(snippet.slice(0, 100), query) }}
          />
        )}
        <div className="flex items-center gap-3 mt-1">
          <span className="text-[10px] text-white/20 uppercase font-mono">{file.extension}</span>
          <span className="text-[10px] text-white/20">·</span>
          <span className="text-[10px] text-white/20 font-mono">{formatSize(file.size)}</span>
          <span className="text-[10px] text-white/20">·</span>
          <span className="text-[10px] text-white/20">
            {format(new Date(file.last_modified), 'MMM d, yyyy')}
          </span>
        </div>
      </div>

      <ChevronRight size={16} className="text-white/15 group-hover:text-white/35 shrink-0 transition-colors" />
    </motion.div>
  );
}

// ─── Preview Panel Component ──────────────────────────────────────────────────
function PreviewPanel({ file, onClose }: { file: FileRecord; onClose: () => void }) {
  const { Icon, bg, color } = getFileIcon(file.type);
  const tags = file.tags?.split(',').filter(Boolean) || [];

  return (
    <div className="flex flex-col h-full w-[300px]">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/5 shrink-0">
        <span className="text-[11px] uppercase tracking-widest text-white/30 font-semibold">Preview</span>
        <button onClick={onClose} className="p-1.5 hover:bg-white/5 rounded-lg text-white/25 hover:text-white/60 transition-colors">
          <X size={16} />
        </button>
      </div>

      {/* Scrollable body */}
      <ScrollArea className="flex-1 overflow-y-auto">
        <div className="p-5 space-y-5">
          {/* Thumbnail */}
          <div className={twMerge('w-full aspect-video rounded-xl flex flex-col items-center justify-center gap-2 border border-white/5', bg)}>
            <Icon size={36} className={twMerge(color, 'opacity-60')} />
            <span className="text-[10px] text-white/30 font-mono text-center px-3 truncate w-full text-center">
              {file.name}
            </span>
          </div>

          {/* File name + path */}
          <div>
            <h3 className="font-bold text-sm text-white/90 break-all leading-snug">{file.name}</h3>
            <p className="text-[11px] text-white/30 font-mono mt-1 break-all">{file.path}</p>
          </div>

          {/* Metadata grid */}
          <div className="grid grid-cols-2 gap-2">
            {[
              { k: 'Type', v: file.extension.toUpperCase() },
              { k: 'Size', v: formatSize(file.size) },
              { k: 'Modified', v: format(new Date(file.last_modified), 'MMM d, yy') },
              { k: 'Category', v: file.category || 'General' },
            ].map(({ k, v }) => (
              <div key={k} className="p-3 rounded-xl bg-white/3 border border-white/5">
                <p className="text-[9px] text-white/30 uppercase tracking-widest mb-1">{k}</p>
                <p className="text-xs font-semibold text-white/80 font-mono truncate">{v}</p>
              </div>
            ))}
          </div>

          {/* OCR text */}
          {file.ocr_text && (
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <Eye size={12} className="text-[#00D9FF]" />
                <span className="text-[10px] uppercase tracking-widest text-[#00D9FF]/70 font-semibold">OCR Text</span>
              </div>
              <div className="p-3 rounded-xl bg-[#00D9FF]/5 border border-[#00D9FF]/10 text-[11px] text-white/60 font-mono leading-relaxed whitespace-pre-wrap">
                {file.ocr_text}
              </div>
            </div>
          )}

          {/* Content preview */}
          {file.content && !file.ocr_text && (
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <FileText size={12} className="text-blue-400" />
                <span className="text-[10px] uppercase tracking-widest text-blue-400/70 font-semibold">Content Preview</span>
              </div>
              <div className="p-3 rounded-xl bg-blue-500/5 border border-blue-500/10 text-[11px] text-white/55 leading-relaxed">
                {file.content.slice(0, 200)}{file.content.length > 200 ? '...' : ''}
              </div>
            </div>
          )}

          {/* Smart tags */}
          {tags.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <Hash size={12} className="text-white/35" />
                <span className="text-[10px] uppercase tracking-widest text-white/30 font-semibold">Smart Tags</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span key={tag} className="text-[10px] px-2.5 py-1 rounded-lg bg-white/5 border border-white/8 text-white/50 font-mono">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Actions */}
      <div className="p-4 border-t border-white/5 flex gap-2 shrink-0">
        <button className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#00D9FF] text-black text-xs font-bold hover:bg-[#00D9FF]/90 transition-colors">
          <FolderOpen size={13} /> Open File
        </button>
        <button className="p-2.5 rounded-xl bg-white/5 border border-white/8 text-white/40 hover:text-white/70 hover:bg-white/8 transition-colors">
          <Copy size={14} />
        </button>
        <button className="p-2.5 rounded-xl bg-white/5 border border-white/8 text-white/40 hover:text-white/70 hover:bg-white/8 transition-colors">
          <Star size={14} />
        </button>
      </div>
    </div>
  );
}

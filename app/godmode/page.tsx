'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search, Folder, FileText, Image as ImageIcon, Video, Music,
  Archive, Code, RefreshCw, Copy, FolderOpen, Trash2, X,
  ChevronRight, ChevronDown, Zap, Database, HardDrive, Clock,
  ArrowLeft, MoreVertical, Eye, Download, AlertTriangle, CheckCircle2,
  MemoryStick, Activity, Shield,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { twMerge } from 'tailwind-merge';
import { useToast } from '@/components/Toast';

interface GodModeFile {
  id: string;
  name: string;
  path: string;
  fullPath: string;
  extension: string;
  size: number;
  lastModified: number;
  isDirectory: boolean;
  type: string;
  isSensitive?: boolean;
  riskLevel?: 'none' | 'low' | 'high' | 'critical';
  category?: string;
}

interface DiskInfo {
  drive: string;
  totalSize: number;
  usedSize: number;
  freeSize: number;
  percentage: number;
}

interface GodModeStats {
  totalFiles: number;
  totalDirectories: number;
  totalSize: number;
  scannedPath: string;
  timestamp: number;
  memoryUsed: number;
  diskInfo?: DiskInfo[];
  systemMemory?: {
    total: number;
    free: number;
    used: number;
  };
}

interface ScanResult {
  files: GodModeFile[];
  stats: GodModeStats;
  truncated: boolean;
  hasMore: boolean;
}

function formatSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function getFileIcon(type: string, size: number = 18, isSensitive?: boolean, riskLevel?: string) {
  const baseColor = isSensitive ? (riskLevel === 'critical' ? 'text-red-500' : 'text-orange-400') : '';
  const iconProps = { size, className: twMerge('flex-shrink-0', baseColor) };
  
  switch (type) {
    case 'image': return <ImageIcon {...iconProps} className={baseColor || 'text-purple-400'} />;
    case 'video': return <Video {...iconProps} className={baseColor || 'text-red-400'} />;
    case 'audio': return <Music {...iconProps} className={baseColor || 'text-green-400'} />;
    case 'archive': return <Archive {...iconProps} className={baseColor || 'text-yellow-400'} />;
    case 'code': return <Code {...iconProps} className={baseColor || 'text-blue-400'} />;
    case 'document': return <FileText {...iconProps} className={baseColor || 'text-cyan-400'} />;
    case 'folder': return <Folder {...iconProps} className={baseColor || 'text-[#00D9FF]'} />;
    case 'executable': return <Zap {...iconProps} className={baseColor || 'text-orange-400'} />;
    default: return <FileText {...iconProps} className={baseColor || 'text-white/40'} />;
  }
}

function getRiskColor(riskLevel?: string) {
  switch (riskLevel) {
    case 'critical': return 'from-red-600/20 to-red-600/5 border-red-500/30 text-red-100';
    case 'high': return 'from-orange-600/20 to-orange-600/5 border-orange-500/30 text-orange-100';
    case 'low': return 'from-yellow-600/20 to-yellow-600/5 border-yellow-500/30 text-yellow-100';
    default: return 'from-blue-600/10 to-blue-600/5 border-blue-500/15 text-blue-100';
  }
}

export default function GodModePage() {
  const { addToast } = useToast();
  const [currentPath, setCurrentPath] = useState('');
  const [files, setFiles] = useState<GodModeFile[]>([]);
  const [stats, setStats] = useState<GodModeStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set());
  const [selectedFile, setSelectedFile] = useState<GodModeFile | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [includeSensitive, setIncludeSensitive] = useState(false);
  const [verificationFile, setVerificationFile] = useState<GodModeFile | null>(null);
  const [verificationStep, setVerificationStep] = useState(0);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Scan all drives on mount
  useEffect(() => {
    scanAllDrives();
  }, []);

  const scanAllDrives = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('allDrives', 'true');
      params.append('q', searchQuery);
      params.append('action', 'scan');
      if (includeSensitive) params.append('includeSensitive', 'true');

      const response = await fetch(`/api/godmode?${params}`);
      const data: ScanResult = await response.json();

      setFiles(data.files);
      setStats(data.stats);
      setCurrentPath('All Drives');
      addToast('✓ Scan complete', 'success', 2000);
    } catch (err) {
      console.error('Scan failed:', err);
      addToast('✗ Scan failed', 'error', 2000);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, includeSensitive, addToast]);

  const scanDirectory = useCallback(async (path: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append('path', path);
      params.append('q', searchQuery);
      params.append('action', 'scan');
      if (includeSensitive) params.append('includeSensitive', 'true');

      const response = await fetch(`/api/godmode?${params}`);
      const data: ScanResult = await response.json();

      setFiles(data.files);
      setStats(data.stats);
      setCurrentPath(data.stats.scannedPath);
    } catch (err) {
      console.error('Scan failed:', err);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, includeSensitive]);

  const handleCopyPath = (path: string) => {
    navigator.clipboard.writeText(path);
    addToast('✓ Path copied to clipboard', 'success', 2000);
  };

  const handleOpenLocation = async (filePath: string) => {
    try {
      await fetch(`/api/godmode?action=info&path=${encodeURIComponent(filePath)}`);
      alert(`Would open: ${filePath}`);
    } catch (err) {
      console.error('Error:', err);
      addToast('✗ Failed to open location', 'error');
    }
  };

  const handleSensitiveFileClick = (file: GodModeFile) => {
    if (file.isSensitive && file.riskLevel === 'critical') {
      setVerificationFile(file);
      setVerificationStep(0);
    } else {
      setSelectedFile(file);
    }
  };

  const completeVerification = () => {
    if (verificationStep === 1 && verificationFile) {
      setSelectedFile(verificationFile);
      setVerificationFile(null);
      setVerificationStep(0);
      addToast('✓ Sensitive file access granted', 'warning', 2000);
    } else {
      setVerificationStep(prev => prev + 1);
    }
  };

  const toggleDirectory = (dirId: string) => {
    const newExpanded = new Set(expandedDirs);
    if (newExpanded.has(dirId)) {
      newExpanded.delete(dirId);
    } else {
      newExpanded.add(dirId);
    }
    setExpandedDirs(newExpanded);
  };

  const filteredFiles = searchQuery
    ? files.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : files;

  const directories = filteredFiles.filter(f => f.isDirectory).sort((a, b) => a.name.localeCompare(b.name));
  const regularFiles = filteredFiles.filter(f => !f.isDirectory).sort((a, b) => a.name.localeCompare(b.name));

  const sensitiveFiles = regularFiles.filter(f => f.isSensitive);
  const normalFiles = regularFiles.filter(f => !f.isSensitive);

  return (
    <div className="h-screen w-screen bg-gradient-to-br from-[#0B0F17] via-[#0D1220] to-[#0A0E15] text-white font-sans overflow-hidden flex flex-col">
      {/* Ambient Background */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-[#00D9FF]/10 blur-[150px] rounded-full" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-purple-600/10 blur-[150px] rounded-full" />
        <div className="absolute top-1/2 left-1/2 w-96 h-96 bg-cyan-600/5 blur-[150px] rounded-full" />
      </div>

      {/* Header */}
      <div className="relative z-10 px-8 py-6 border-b border-white/5 backdrop-blur-xl bg-black/20">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-[#00D9FF] to-blue-600 shadow-lg shadow-[#00D9FF]/20">
              <Database size={20} className="text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold bg-gradient-to-r from-[#00D9FF] to-blue-400 bg-clip-text text-transparent">
                God Mode
              </h1>
              <p className="text-xs text-white/30 font-mono mt-0.5">Full System File Access & Intelligence</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIncludeSensitive(!includeSensitive)}
              className={twMerge(
                'flex items-center gap-2 px-3 py-2 rounded-lg border backdrop-blur-sm transition-all',
                includeSensitive
                  ? 'bg-red-600/20 border-red-500/40 text-red-300'
                  : 'bg-white/5 border-white/8 text-white/50 hover:bg-white/8'
              )}
            >
              <Shield size={14} />
              <span className="text-xs font-medium">Sensitive Files</span>
            </button>
            {stats && (
              <div className="flex items-center gap-4 text-xs">
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 border border-white/8 backdrop-blur-sm">
                  <MemoryStick size={12} className="text-[#00D9FF]" />
                  <span className="text-white/70">{stats.memoryUsed} MB</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative group mb-4">
          <div className="absolute inset-0 bg-gradient-to-r from-[#00D9FF]/0 via-[#00D9FF]/5 to-blue-600/0 rounded-xl opacity-0 group-focus-within:opacity-100 transition-opacity blur" />
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-white/25 group-focus-within:text-[#00D9FF] transition-colors" size={18} />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search files globally across all drives..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="relative w-full pl-11 pr-4 py-3.5 bg-white/3 border border-white/10 rounded-xl outline-none text-white placeholder:text-white/20 transition-all hover:bg-white/5 hover:border-white/15 focus:bg-white/8 focus:border-[#00D9FF]/40 focus:ring-2 focus:ring-[#00D9FF]/20 backdrop-blur-sm"
          />
        </div>

        {/* Stats Grid */}
        {stats && (
          <div className="grid grid-cols-7 gap-2">
            <div className="p-3 rounded-xl bg-gradient-to-br from-blue-600/10 to-blue-600/5 border border-blue-500/15 backdrop-blur-sm hover:border-blue-500/25 transition-colors">
              <p className="text-[10px] text-blue-300/70 uppercase tracking-widest mb-1">Files</p>
              <p className="text-sm font-bold text-blue-300">{stats.totalFiles.toLocaleString()}</p>
            </div>
            <div className="p-3 rounded-xl bg-gradient-to-br from-purple-600/10 to-purple-600/5 border border-purple-500/15 backdrop-blur-sm hover:border-purple-500/25 transition-colors">
              <p className="text-[10px] text-purple-300/70 uppercase tracking-widest mb-1">Folders</p>
              <p className="text-sm font-bold text-purple-300">{stats.totalDirectories.toLocaleString()}</p>
            </div>
            <div className="p-3 rounded-xl bg-gradient-to-br from-cyan-600/10 to-cyan-600/5 border border-cyan-500/15 backdrop-blur-sm hover:border-cyan-500/25 transition-colors">
              <p className="text-[10px] text-cyan-300/70 uppercase tracking-widest mb-1">Total Size</p>
              <p className="text-sm font-bold text-cyan-300">{formatSize(stats.totalSize)}</p>
            </div>
            <div className="p-3 rounded-xl bg-gradient-to-br from-pink-600/10 to-pink-600/5 border border-pink-500/15 backdrop-blur-sm hover:border-pink-500/25 transition-colors">
              <p className="text-[10px] text-pink-300/70 uppercase tracking-widest mb-1">Scan Time</p>
              <p className="text-sm font-bold text-pink-300">{format(new Date(stats.timestamp), 'HH:mm')}</p>
            </div>
            {stats.systemMemory && (
              <>
                <div className="p-3 rounded-xl bg-gradient-to-br from-orange-600/10 to-orange-600/5 border border-orange-500/15 backdrop-blur-sm">
                  <p className="text-[10px] text-orange-300/70 uppercase tracking-widest mb-1">RAM Total</p>
                  <p className="text-sm font-bold text-orange-300">{stats.systemMemory.total} GB</p>
                </div>
                <div className="p-3 rounded-xl bg-gradient-to-br from-green-600/10 to-green-600/5 border border-green-500/15 backdrop-blur-sm">
                  <p className="text-[10px] text-green-300/70 uppercase tracking-widest mb-1">RAM Free</p>
                  <p className="text-sm font-bold text-green-300">{stats.systemMemory.free} GB</p>
                </div>
              </>
            )}
            <button
              onClick={() => scanAllDrives()}
              disabled={loading}
              className="p-3 rounded-xl bg-gradient-to-br from-[#00D9FF]/20 to-blue-600/10 border border-[#00D9FF]/30 hover:border-[#00D9FF]/50 backdrop-blur-sm transition-all disabled:opacity-50 flex items-center justify-center"
            >
              <RefreshCw size={16} className={twMerge('text-[#00D9FF]', loading && 'animate-spin')} />
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="relative z-10 flex-1 overflow-hidden flex gap-4 p-6">
        {/* Files List */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="space-y-4">
            {/* Directories */}
            {directories.length > 0 && (
              <div>
                <p className="text-[11px] uppercase tracking-widest text-white/30 font-semibold px-3 py-2 mb-2">
                  📁 Folders ({directories.length})
                </p>
                <div className="space-y-1">
                  {directories.map((file) => (
                    <motion.div key={file.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }}>
                      <div
                        className={twMerge(
                          'group p-3 rounded-xl border backdrop-blur-sm cursor-pointer transition-all',
                          selectedFile?.id === file.id
                            ? 'bg-[#00D9FF]/15 border-[#00D9FF]/40'
                            : 'bg-white/3 border-white/8 hover:bg-white/6 hover:border-white/12'
                        )}
                        onClick={() => setSelectedFile(file)}
                      >
                        <div className="flex items-center gap-3">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleDirectory(file.id);
                            }}
                            className="p-1 hover:bg-white/10 rounded-lg transition-colors"
                          >
                            {expandedDirs.has(file.id) ? (
                              <ChevronDown size={14} className="text-white/50" />
                            ) : (
                              <ChevronRight size={14} className="text-white/50" />
                            )}
                          </button>
                          {getFileIcon(file.type, 16, file.isSensitive, file.riskLevel)}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white/90 truncate">{file.name}</p>
                            <p className="text-xs text-white/30 font-mono truncate">{file.path}</p>
                          </div>
                          {file.isSensitive && (
                            <div className={twMerge(
                              'px-2 py-1 rounded-lg text-[9px] font-semibold uppercase tracking-wider',
                              file.riskLevel === 'critical' ? 'bg-red-600/30 text-red-300' : 'bg-orange-600/30 text-orange-300'
                            )}>
                              {file.riskLevel}
                            </div>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyPath(file.fullPath);
                            }}
                            className="p-1.5 opacity-0 group-hover:opacity-100 rounded-lg hover:bg-white/10 transition-all"
                            title="Copy path"
                          >
                            <Copy size={13} className="text-white/40 hover:text-[#00D9FF]" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Normal Files */}
            {normalFiles.length > 0 && (
              <div>
                <p className="text-[11px] uppercase tracking-widest text-white/30 font-semibold px-3 py-2 mb-2">
                  📄 Files ({normalFiles.length})
                </p>
                <div className="space-y-1">
                  {normalFiles.slice(0, 150).map((file) => (
                    <motion.div key={file.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }}>
                      <div
                        className={twMerge(
                          'group p-3 rounded-xl border backdrop-blur-sm cursor-pointer transition-all',
                          selectedFile?.id === file.id
                            ? 'bg-[#00D9FF]/15 border-[#00D9FF]/40'
                            : 'bg-white/3 border-white/8 hover:bg-white/6 hover:border-white/12'
                        )}
                        onClick={() => setSelectedFile(file)}
                      >
                        <div className="flex items-center gap-3">
                          {getFileIcon(file.type)}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-white/90 truncate">{file.name}</p>
                            <div className="flex items-center gap-2 text-[11px] text-white/40 mt-1">
                              <span className="font-mono">{file.extension.toUpperCase()}</span>
                              <span>·</span>
                              <span>{formatSize(file.size)}</span>
                              <span>·</span>
                              <span>{format(new Date(file.lastModified), 'MMM d, HH:mm')}</span>
                            </div>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyPath(file.fullPath);
                            }}
                            className="p-1.5 opacity-0 group-hover:opacity-100 rounded-lg hover:bg-white/10 transition-all"
                            title="Copy path"
                          >
                            <Copy size={13} className="text-white/40 hover:text-[#00D9FF]" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Sensitive Files */}
            {sensitiveFiles.length > 0 && includeSensitive && (
              <div>
                <p className="text-[11px] uppercase tracking-widest text-red-300/60 font-semibold px-3 py-2 mb-2">
                  ⚠️ Sensitive System Files ({sensitiveFiles.length})
                </p>
                <div className="space-y-1">
                  {sensitiveFiles.slice(0, 50).map((file) => (
                    <motion.div key={file.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }}>
                      <div
                        className={twMerge(
                          'group p-3 rounded-xl border backdrop-blur-sm cursor-pointer transition-all',
                          getRiskColor(file.riskLevel),
                          selectedFile?.id === file.id && 'ring-2 ring-offset-2 ring-offset-[#0B0F17]'
                        )}
                        onClick={() => handleSensitiveFileClick(file)}
                      >
                        <div className="flex items-center gap-3">
                          {getFileIcon(file.type, 16, true, file.riskLevel)}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{file.name}</p>
                            <div className="flex items-center gap-2 text-[11px] mt-1">
                              <AlertTriangle size={10} />
                              <span className="font-mono">{file.riskLevel?.toUpperCase()} RISK</span>
                              <span>·</span>
                              <span>{formatSize(file.size)}</span>
                            </div>
                          </div>
                          <Shield size={14} className="opacity-50" />
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {filteredFiles.length === 0 && !loading && (
              <div className="p-8 text-center">
                <Search size={32} className="mx-auto text-white/10 mb-4" />
                <p className="text-white/30">No files found</p>
              </div>
            )}
          </div>
        </div>

        {/* Preview Panel */}
        <AnimatePresence>
          {selectedFile && (
            <motion.div
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 380, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="shrink-0 rounded-xl overflow-hidden"
            >
              <div className={twMerge(
                'h-full bg-gradient-to-br border backdrop-blur-xl rounded-xl flex flex-col overflow-hidden',
                selectedFile.isSensitive && selectedFile.riskLevel === 'critical'
                  ? 'from-red-600/15 to-red-600/5 border-red-500/30'
                  : 'from-white/8 to-white/3 border-white/15'
              )}>
                {/* Header */}
                <div className="px-5 py-4 border-b border-white/8 shrink-0 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] uppercase tracking-widest text-white/30 font-semibold">Details</span>
                    {selectedFile.isSensitive && (
                      <AlertTriangle size={12} className={selectedFile.riskLevel === 'critical' ? 'text-red-400' : 'text-orange-400'} />
                    )}
                  </div>
                  <button onClick={() => setSelectedFile(null)} className="p-1 hover:bg-white/10 rounded-lg transition-colors">
                    <X size={16} className="text-white/50" />
                  </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-5 space-y-5">
                  {/* Icon */}
                  <div className={twMerge(
                    'flex items-center justify-center h-20 rounded-xl border backdrop-blur-sm',
                    selectedFile.isSensitive && selectedFile.riskLevel === 'critical'
                      ? 'bg-red-600/20 border-red-500/30'
                      : 'bg-gradient-to-br from-white/10 to-white/5 border-white/10'
                  )}>
                    {getFileIcon(selectedFile.type, 32, selectedFile.isSensitive, selectedFile.riskLevel)}
                  </div>

                  {/* Name */}
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/30 mb-1">Name</p>
                    <p className="text-sm font-semibold text-white/90 break-all">{selectedFile.name}</p>
                  </div>

                  {/* Category */}
                  {selectedFile.category && (
                    <div>
                      <p className="text-[10px] uppercase tracking-widest text-white/30 mb-1">Category</p>
                      <p className="text-xs font-semibold text-white/60">{selectedFile.category}</p>
                    </div>
                  )}

                  {/* Path */}
                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/30 mb-1">Full Path</p>
                    <p className="text-xs text-white/60 font-mono break-all bg-white/3 p-2 rounded-lg border border-white/8">
                      {selectedFile.fullPath}
                    </p>
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="p-3 rounded-lg bg-white/5 border border-white/8">
                      <p className="text-[10px] text-white/30 uppercase tracking-widest mb-1">Type</p>
                      <p className="text-xs font-semibold text-white/80 capitalize">{selectedFile.type}</p>
                    </div>
                    <div className="p-3 rounded-lg bg-white/5 border border-white/8">
                      <p className="text-[10px] text-white/30 uppercase tracking-widest mb-1">Size</p>
                      <p className="text-xs font-semibold text-white/80">{formatSize(selectedFile.size)}</p>
                    </div>
                    <div className="col-span-2 p-3 rounded-lg bg-white/5 border border-white/8">
                      <p className="text-[10px] text-white/30 uppercase tracking-widest mb-1">Modified</p>
                      <p className="text-xs font-semibold text-white/80">{format(new Date(selectedFile.lastModified), 'MMM d, yyyy HH:mm:ss')}</p>
                    </div>
                  </div>

                  {/* Extension */}
                  <div className="p-3 rounded-lg bg-white/5 border border-white/8">
                    <p className="text-[10px] text-white/30 uppercase tracking-widest mb-1">Extension</p>
                    <p className="text-xs font-mono font-semibold text-[#00D9FF]">.{selectedFile.extension}</p>
                  </div>
                </div>

                {/* Actions */}
                <div className="px-5 py-4 border-t border-white/8 shrink-0 space-y-2">
                  <button
                    onClick={() => handleCopyPath(selectedFile.fullPath)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-gradient-to-r from-[#00D9FF]/30 to-blue-600/20 hover:from-[#00D9FF]/40 hover:to-blue-600/30 border border-[#00D9FF]/30 text-white/90 text-xs font-semibold transition-all"
                  >
                    <Copy size={13} />
                    Copy Path
                  </button>
                  <button
                    onClick={() => handleOpenLocation(selectedFile.fullPath)}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-gradient-to-r from-purple-600/20 to-pink-600/20 hover:from-purple-600/30 hover:to-pink-600/30 border border-purple-500/30 text-white/90 text-xs font-semibold transition-all"
                  >
                    <FolderOpen size={13} />
                    Open Location
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* 2-Step Verification Modal */}
      <AnimatePresence>
        {verificationFile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-md z-50 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-md bg-gradient-to-br from-red-600/20 to-red-600/10 border border-red-500/30 rounded-2xl p-8 backdrop-blur-xl"
            >
              <div className="flex items-center justify-center w-12 h-12 mx-auto mb-6 rounded-full bg-red-600/30 border border-red-500/30">
                <AlertTriangle size={24} className="text-red-400" />
              </div>

              <h2 className="text-xl font-bold text-center text-white mb-2">Critical System File</h2>
              <p className="text-sm text-white/60 text-center mb-6">
                This is a sensitive system file that could affect OS stability. Continue?
              </p>

              {verificationStep === 0 ? (
                <div className="space-y-3 mb-6">
                  <p className="text-xs text-red-300/70 font-semibold uppercase tracking-wider text-center">
                    ⚠️ Step 1: Read warning
                  </p>
                  <div className="p-4 rounded-lg bg-red-600/10 border border-red-500/20">
                    <p className="text-xs text-red-200 leading-relaxed">
                      Accessing or modifying system files can cause Windows to become unstable or unbootable. Proceed only if you know what you're doing.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 mb-6">
                  <p className="text-xs text-orange-300/70 font-semibold uppercase tracking-wider text-center">
                    ✓ Step 2: Confirm access
                  </p>
                  <div className="p-4 rounded-lg bg-green-600/10 border border-green-500/20">
                    <p className="text-xs text-green-200">
                      You understand the risks and want to access this critical file.
                    </p>
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => {
                    setVerificationFile(null);
                    setVerificationStep(0);
                  }}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-white/10 border border-white/20 hover:bg-white/15 text-white text-xs font-semibold transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={completeVerification}
                  className={twMerge(
                    'flex-1 py-2.5 px-4 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2',
                    verificationStep === 1
                      ? 'bg-gradient-to-r from-green-600/40 to-emerald-600/30 border border-green-500/40 text-green-300 hover:from-green-600/50 hover:to-emerald-600/40'
                      : 'bg-gradient-to-r from-orange-600/30 to-red-600/30 border border-orange-500/40 text-orange-300 hover:from-orange-600/40 hover:to-red-600/40'
                  )}
                >
                  {verificationStep === 1 ? (
                    <>
                      <CheckCircle2 size={14} />
                      Grant Access
                    </>
                  ) : (
                    'I Understand'
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading Indicator */}
      {loading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center"
        >
          <div className="text-center">
            <div className="inline-flex p-4 rounded-xl bg-gradient-to-br from-white/10 to-white/5 border border-white/15 backdrop-blur-xl mb-4">
              <RefreshCw size={24} className="text-[#00D9FF] animate-spin" />
            </div>
            <p className="text-white/70 font-medium">Scanning files...</p>
            <p className="text-white/30 text-xs mt-1">This may take a moment across all drives</p>
          </div>
        </motion.div>
      )}

      <style>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 3px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.2);
        }
      `}</style>
    </div>
  );
}

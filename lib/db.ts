import path from 'path';
import fs from 'fs';

// ─── Types ────────────────────────────────────────────────────────────────────
export interface FileRecord {
  id: number;
  name: string;
  path: string;
  extension: string;
  type: string;
  size: number;
  last_modified: number;
  content: string | null;
  ocr_text: string | null;
  tags: string | null;
  hash: string | null;
  category: string | null;
  indexed_at: number;
}

export interface StatsResult {
  total_files: number;
  total_size: number;
  doc_count: number;
  ima_count: number;
  vid_count: number;
  aud_count: number;
  arc_count: number;
  fol_count: number;
}

// ─── In-memory store (replaces SQLite for browser-compatible Next.js) ─────────
// In production Electron app, swap this for better-sqlite3

let _files: FileRecord[] = [];
let _nextId = 1;
let _recentSearches: string[] = [];

function detectType(ext: string): string {
  const e = ext.toLowerCase().replace('.', '');
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'ico'].includes(e)) return 'image';
  if (['mp4', 'mov', 'avi', 'mkv', 'webm'].includes(e)) return 'video';
  if (['mp3', 'wav', 'flac', 'aac', 'ogg'].includes(e)) return 'audio';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(e)) return 'archive';
  if (['pdf', 'doc', 'docx', 'txt', 'md', 'xlsx', 'xls', 'pptx', 'csv'].includes(e)) return 'document';
  return 'other';
}

function detectCategory(name: string, content: string): string {
  const n = name.toLowerCase();
  const c = (content || '').toLowerCase();
  if (n.includes('resume') || n.includes('cv') || c.includes('experience')) return 'Resume';
  if (n.includes('invoice') || n.includes('receipt') || c.includes('total amount')) return 'Invoice';
  if (n.includes('certificate') || c.includes('certified')) return 'Certificate';
  if (n.includes('tax') || c.includes('tax return')) return 'Tax';
  if (n.includes('note') || n.includes('notes')) return 'Notes';
  if (n.includes('screenshot') || n.includes('screen')) return 'Screenshot';
  return 'General';
}

// ─── Seed disabled - Using God Mode for real system files ─────────────────────
function seedDemoData() {
  if (_files.length > 0) return;
  // Demo data removed - System now uses real files from God Mode API
  _recentSearches = [];
}

seedDemoData();

// ─── Public API ───────────────────────────────────────────────────────────────

export function searchFiles(query: string, type?: string): FileRecord[] {
  let results = [..._files];

  if (type) {
    results = results.filter((f) => f.type === type);
  }

  if (query) {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    results = results.filter((f) => {
      const haystack = [
        f.name, f.path, f.content, f.ocr_text, f.tags, f.category
      ].filter(Boolean).join(' ').toLowerCase();
      return terms.some((t) => haystack.includes(t));
    });

    // Score by relevance
    results = results.sort((a, b) => {
      const scoreA = calcScore(a, terms);
      const scoreB = calcScore(b, terms);
      return scoreB - scoreA;
    });

    // Track recent search
    if (!_recentSearches.includes(query)) {
      _recentSearches.unshift(query);
      _recentSearches = _recentSearches.slice(0, 8);
    }
  }

  return results;
}

function calcScore(f: FileRecord, terms: string[]): number {
  let score = 0;
  for (const t of terms) {
    if (f.name.toLowerCase().includes(t)) score += 10;
    if (f.tags?.toLowerCase().includes(t)) score += 8;
    if (f.ocr_text?.toLowerCase().includes(t)) score += 7;
    if (f.content?.toLowerCase().includes(t)) score += 5;
    if (f.path.toLowerCase().includes(t)) score += 2;
  }
  return score;
}

export function getStats() {
  return {
    total_files: _files.length,
    total_size: _files.reduce((s, f) => s + f.size, 0),
    doc_count: _files.filter((f) => f.type === 'document').length,
    ima_count: _files.filter((f) => f.type === 'image').length,
    vid_count: _files.filter((f) => f.type === 'video').length,
    aud_count: _files.filter((f) => f.type === 'audio').length,
    arc_count: _files.filter((f) => f.type === 'archive').length,
    fol_count: _files.filter((f) => f.type === 'folder').length,
  };
}

export function getRecentSearches(): string[] {
  return _recentSearches;
}

export function getDuplicates() {
  const hashMap: Record<string, FileRecord[]> = {};
  _files.forEach((f) => {
    if (f.hash) {
      if (!hashMap[f.hash]) hashMap[f.hash] = [];
      hashMap[f.hash].push(f);
    }
  });

  const groups = Object.values(hashMap).filter((g) => g.length > 1);
  const spaceSaved = groups.reduce((total, g) => {
    // space saved = size * (duplicates - 1)
    return total + g[0].size * (g.length - 1);
  }, 0);

  return { duplicates: groups, spaceSaved };
}

export function addFile(data: Omit<FileRecord, 'id' | 'indexed_at'>) {
  const existing = _files.findIndex((f) => f.path === data.path && f.name === data.name);
  if (existing >= 0) {
    _files[existing] = { ..._files[existing], ...data };
    return _files[existing];
  }
  const record: FileRecord = { ...data, id: _nextId++, indexed_at: Date.now() };
  _files.push(record);
  return record;
}

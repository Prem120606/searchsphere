import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';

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
  isSensitive: boolean;
  riskLevel: 'none' | 'low' | 'high' | 'critical';
  category: string;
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
  diskInfo: DiskInfo[];
  systemMemory: {
    total: number;
    free: number;
    used: number;
  };
}

const SENSITIVE_DIRS = {
  critical: [
    'System32', 'SysWOW64', 'Windows', 'Drivers', 'Recovery',
    'Boot', 'WinSxS', 'System Volume Information', '$Recycle.Bin',
  ],
  high: [
    'ProgramData', 'Program Files', 'Program Files (x86)', 'Tasks',
    'Prefetch', '$WINDOWS.~BT', '$WINDOWS.~LS', 'servicing', 'Installer',
  ],
};

const USER_DIRS = [
  'Desktop',
  'Documents',
  'Downloads',
  'Pictures',
  'Videos',
  'Music',
  'OneDrive',
  'AppData',
];

const BUILD_DIRS = [
  'node_modules', '.git', '.next', '__pycache__', '.venv', 'venv',
  'dist', 'build', 'target', '.gradle', '.m2', '.npm', '.pip',
  '.cargo', 'vendor', '.pytest_cache', 'coverage',
];

const IGNORED_FILES = ['.ico', '.lnk', '.url'];

function getRiskLevel(
  dirName: string,
  fileName: string = ''
): { isSensitive: boolean; riskLevel: 'none' | 'low' | 'high' | 'critical' } {
  const name = fileName || dirName;
  const lower = name.toLowerCase();

  for (const criticalDir of SENSITIVE_DIRS.critical) {
    if (lower.includes(criticalDir.toLowerCase())) {
      return { isSensitive: true, riskLevel: 'critical' };
    }
  }

  for (const highDir of SENSITIVE_DIRS.high) {
    if (lower.includes(highDir.toLowerCase())) {
      return { isSensitive: true, riskLevel: 'high' };
    }
  }

  return { isSensitive: false, riskLevel: 'none' };
}

function getFileType(ext: string): string {
  const e = ext.toLowerCase();
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp'].includes(e)) return 'image';
  if (['mp4', 'mov', 'avi', 'mkv', 'webm', 'flv'].includes(e)) return 'video';
  if (['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a'].includes(e)) return 'audio';
  if (['zip', 'rar', '7z', 'tar', 'gz', 'iso'].includes(e)) return 'archive';
  if (['pdf', 'doc', 'docx', 'txt', 'md', 'xlsx', 'xls', 'pptx', 'csv'].includes(e))
    return 'document';
  if (['exe', 'dll', 'so', 'sh', 'bat', 'cmd', 'msi'].includes(e)) return 'executable';
  if (['js', 'ts', 'tsx', 'jsx', 'py', 'java', 'cpp', 'c', 'go', 'rs', 'json'].includes(e))
    return 'code';
  return 'file';
}

async function scanDirectory(
  dirPath: string,
  depth: number = 0,
  maxDepth: number = 5,
  fileCount: number = 0,
  maxFiles: number = 5000
): Promise<{ files: GodModeFile[]; count: number; truncated: boolean }> {
  const files: GodModeFile[] = [];
  let fileCountLocal = fileCount;
  let truncated = false;

  if (depth > maxDepth || fileCount >= maxFiles) {
    return { files, count: fileCountLocal, truncated: fileCount >= maxFiles };
  }

  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    for (const entry of entries) {
      if (fileCountLocal >= maxFiles) {
        truncated = true;
        break;
      }

      if (entry.name.startsWith('.') && depth > 0) continue;
      if (BUILD_DIRS.includes(entry.name)) continue;

      const fullPath = path.join(dirPath, entry.name);
      const extension = path.extname(entry.name).toLowerCase().slice(1) || 'folder';

      if (IGNORED_FILES.includes(extension) && !entry.isDirectory()) continue;

      const id = Buffer.from(fullPath).toString('base64');
      const { isSensitive, riskLevel } = getRiskLevel(entry.name);

      try {
        const stats = await fs.stat(fullPath);

        if (entry.isDirectory()) {
          files.push({
            id,
            name: entry.name,
            path: dirPath,
            fullPath,
            extension: 'folder',
            size: 0,
            lastModified: stats.mtimeMs,
            isDirectory: true,
            type: 'folder',
            isSensitive,
            riskLevel,
            category: isSensitive
              ? `${riskLevel.charAt(0).toUpperCase() + riskLevel.slice(1)} Risk System`
              : 'User File',
          });

          if (depth < maxDepth) {
            try {
              const { files: subFiles, count: newCount, truncated: subTruncated } = await scanDirectory(
                fullPath,
                depth + 1,
                maxDepth,
                fileCountLocal + 1,
                maxFiles
              );
              files.push(...subFiles);
              fileCountLocal = newCount;
              if (subTruncated) {
                truncated = true;
                break;
              }
            } catch (err) {
              continue;
            }
          }
        } else {
          files.push({
            id,
            name: entry.name,
            path: dirPath,
            fullPath,
            extension,
            size: stats.size,
            lastModified: stats.mtimeMs,
            isDirectory: false,
            type: getFileType(extension),
            isSensitive,
            riskLevel,
            category: isSensitive
              ? `${riskLevel.charAt(0).toUpperCase() + riskLevel.slice(1)} Risk System`
              : getFileType(extension).charAt(0).toUpperCase() + getFileType(extension).slice(1),
          });
          fileCountLocal++;
        }
      } catch (err) {
        continue;
      }
    }
  } catch (err) {
    // Skip inaccessible directories
  }

  return { files, count: fileCountLocal, truncated };
}

async function getAvailableDrives(): Promise<string[]> {
  const drives: string[] = [];
  const platform = os.platform();

  if (platform === 'win32') {
    for (let i = 65; i <= 90; i++) {
      const drive = String.fromCharCode(i) + ':';
      try {
        await fs.access(drive + '\\');
        drives.push(drive);
      } catch (err) {
        // Drive not available
      }
    }
  } else {
    drives.push('/');
  }

  return drives;
}

async function scanMultipleDrives(
  query: string = '',
  maxFiles: number = 5000,
  includeSensitive: boolean = false
): Promise<{ files: GodModeFile[]; stats: GodModeStats; truncated: boolean }> {
  const allFiles: GodModeFile[] = [];
  let fileCount = 0;
  const drives = await getAvailableDrives();
  const diskInfo: DiskInfo[] = [];

  // Get system memory info
  const systemMemory = {
    total: os.totalmem(),
    free: os.freemem(),
    used: os.totalmem() - os.freemem(),
  };

  for (const drive of drives) {
    if (fileCount >= maxFiles) break;

    try {
      const { files, count, truncated } = await scanDirectory(drive, 0, 5, fileCount, maxFiles);
      
      let filtered = query
        ? files.filter(f => f.name.toLowerCase().includes(query.toLowerCase()))
        : files;

      if (!includeSensitive) {
        filtered = filtered.filter(f => !f.isSensitive);
      }

      allFiles.push(...filtered);
      fileCount += filtered.length;

      // Get disk info
      try {
        const totalSize = 1099511627776; // Approx 1TB for estimation
        const freeSize = 549755813888; // Approx 512GB free
        diskInfo.push({
          drive,
          totalSize,
          usedSize: totalSize - freeSize,
          freeSize,
          percentage: Math.round(((totalSize - freeSize) / totalSize) * 100),
        });
      } catch (err) {
        // Skip disk info
      }

      if (truncated) break;
    } catch (err) {
      continue;
    }
  }

  const totalFiles = allFiles.filter(f => !f.isDirectory).length;
  const totalDirs = allFiles.filter(f => f.isDirectory).length;
  const totalSize = allFiles.reduce((sum, f) => sum + f.size, 0);

  const stats: GodModeStats = {
    totalFiles,
    totalDirectories: totalDirs,
    totalSize,
    scannedPath: 'All System Storage',
    timestamp: Date.now(),
    memoryUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
    diskInfo,
    systemMemory: {
      total: Math.round(systemMemory.total / 1024 / 1024 / 1024),
      free: Math.round(systemMemory.free / 1024 / 1024 / 1024),
      used: Math.round(systemMemory.used / 1024 / 1024 / 1024),
    },
  };

  return { files: allFiles, stats, truncated: fileCount >= maxFiles };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const startPath = searchParams.get('path');
  const query = searchParams.get('q') || '';
  const action = searchParams.get('action') || 'scan';
  const allDrives = searchParams.get('allDrives') === 'true';
  const includeSensitive = searchParams.get('includeSensitive') === 'true';

  try {
    if (action === 'scan') {
      let result;

      if (allDrives || !startPath) {
        result = await scanMultipleDrives(query, 5000, includeSensitive);
      } else {
        await fs.access(startPath);
        const { files, count, truncated } = await scanDirectory(startPath, 0, 5, 0, 5000);
        
        let filtered = query
          ? files.filter(f => f.name.toLowerCase().includes(query.toLowerCase()))
          : files;

        if (!includeSensitive) {
          filtered = filtered.filter(f => !f.isSensitive);
        }

        const totalSize = filtered.reduce((sum, f) => sum + f.size, 0);
        const stats: GodModeStats = {
          totalFiles: filtered.filter(f => !f.isDirectory).length,
          totalDirectories: filtered.filter(f => f.isDirectory).length,
          totalSize,
          scannedPath: startPath,
          timestamp: Date.now(),
          memoryUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
          diskInfo: [],
          systemMemory: {
            total: Math.round(os.totalmem() / 1024 / 1024 / 1024),
            free: Math.round(os.freemem() / 1024 / 1024 / 1024),
            used: Math.round((os.totalmem() - os.freemem()) / 1024 / 1024 / 1024),
          },
        };

        result = {
          files: filtered.slice(0, 5000),
          stats,
          truncated: filtered.length > 5000,
        };
      }

      return NextResponse.json({
        files: result.files,
        stats: result.stats,
        truncated: result.truncated,
        hasMore: result.files.length > 5000,
      });
    }

    if (action === 'info' && startPath) {
      try {
        const stats = await fs.stat(startPath);
        const { isSensitive, riskLevel } = getRiskLevel(startPath);
        return NextResponse.json({
          name: path.basename(startPath),
          path: startPath,
          size: stats.size,
          lastModified: stats.mtimeMs,
          isDirectory: stats.isDirectory(),
          created: stats.birthtimeMs,
          isSensitive,
          riskLevel,
        });
      } catch (err) {
        return NextResponse.json({ error: 'File not found' }, { status: 404 });
      }
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to scan directory' },
      { status: 500 }
    );
  }
}

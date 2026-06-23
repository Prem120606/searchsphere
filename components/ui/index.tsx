// Minimal UI components — no external dependency needed

import { twMerge } from 'tailwind-merge';
import React from 'react';

// ─── Button ──────────────────────────────────────────────────────────────────
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({ variant = 'default', size = 'md', className, children, ...props }: ButtonProps) {
  return (
    <button
      className={twMerge(
        'inline-flex items-center justify-center rounded-xl font-medium transition-all focus:outline-none disabled:opacity-50',
        size === 'sm' && 'px-3 py-1.5 text-xs',
        size === 'md' && 'px-4 py-2 text-sm',
        size === 'lg' && 'px-6 py-3 text-base',
        variant === 'default' && 'bg-[#00D9FF] text-black hover:bg-[#00D9FF]/90',
        variant === 'ghost' && 'bg-transparent hover:bg-white/5 text-white/70 hover:text-white',
        variant === 'outline' && 'bg-transparent border border-white/10 hover:bg-white/5 text-white/70 hover:text-white',
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

// ─── Badge ───────────────────────────────────────────────────────────────────
interface BadgeProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'default' | 'outline';
}

export function Badge({ children, className, variant = 'default' }: BadgeProps) {
  return (
    <span
      className={twMerge(
        'inline-flex items-center rounded-lg px-2.5 py-0.5 text-xs font-medium',
        variant === 'outline' && 'border border-current',
        className
      )}
    >
      {children}
    </span>
  );
}

// ─── Card ────────────────────────────────────────────────────────────────────
export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={twMerge('rounded-2xl border border-white/5 bg-white/2', className)}>
      {children}
    </div>
  );
}

export function CardContent({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={twMerge('p-4', className)}>{children}</div>;
}

// ─── ScrollArea ──────────────────────────────────────────────────────────────
export function ScrollArea({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={twMerge('overflow-y-auto scrollbar-thin', className)}>
      {children}
    </div>
  );
}

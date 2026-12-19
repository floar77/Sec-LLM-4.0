'use client';

import * as React from 'react';
import { cn } from '@/lib/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  icon?: React.ReactNode;
  trailing?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, icon, trailing, ...props }, ref) => (
    <div className="relative">
      {icon ? (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
          {icon}
        </span>
      ) : null}
      <input
        ref={ref}
        className={cn(
          'h-11 w-full rounded-lg border border-line bg-ink-900 px-3 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-accent/70 focus:outline-none focus:ring-2 focus:ring-accent/25',
          icon && 'pl-10',
          trailing && 'pr-11',
          className
        )}
        {...props}
      />
      {trailing ? (
        <span className="absolute right-2 top-1/2 -translate-y-1/2">{trailing}</span>
      ) : null}
    </div>
  )
);

Input.displayName = 'Input';

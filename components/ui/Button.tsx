import { type ButtonHTMLAttributes, forwardRef } from 'react';
import { cn } from '@/lib/utils';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary';
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', disabled, ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled}
        className={cn(
          'inline-flex items-center justify-center rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
          variant === 'primary' && 'bg-slate-900 text-white hover:bg-slate-800',
          variant === 'secondary' && 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50',
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

'use client';

import { ButtonHTMLAttributes, forwardRef, ReactElement, cloneElement, isValidElement } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  /**
   * Render the button's styles on a single child element (typically a <Link>)
   * instead of a native <button>. This avoids invalid <button><a/></button>
   * nesting when the "button" is really a navigation control.
   */
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', variant = 'primary', size = 'md', loading, disabled, children, asChild, ...props }, ref) => {
    const baseStyles = 'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';

    const variants = {
      primary: 'bg-accent-500 text-white hover:bg-accent-600 focus-visible:ring-accent-500 shadow-glow',
      secondary: 'bg-space-100 text-space-900 hover:bg-space-200 focus-visible:ring-space-500 dark:bg-space-800 dark:text-space-100 dark:hover:bg-space-700',
      ghost: 'bg-transparent text-space-600 hover:bg-space-100 focus-visible:ring-space-500 dark:text-space-400 dark:hover:bg-space-800',
      danger: 'bg-red-500 text-white hover:bg-red-600 focus-visible:ring-red-500',
      outline: 'border border-space-300 bg-transparent text-space-700 hover:bg-space-50 focus-visible:ring-space-500 dark:border-space-600 dark:text-space-300 dark:hover:bg-space-800',
    };

    const sizes = {
      sm: 'px-3 py-1.5 text-xs',
      md: 'px-4 py-2.5 text-sm',
      lg: 'px-6 py-3 text-base',
    };

    const composedClassName = [
      baseStyles,
      variants[variant],
      sizes[size],
      disabled ? 'pointer-events-none opacity-50' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ');

    if (asChild && isValidElement(children)) {
      const child = children as ReactElement<{ className?: string }>;
      return cloneElement(child, {
        className: [composedClassName, child.props.className ?? ''].filter(Boolean).join(' '),
      });
    }

    return (
      <button
        ref={ref}
        className={composedClassName}
        disabled={disabled || loading}
        {...props}
      >
        {loading && (
          <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
              fill="none"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';

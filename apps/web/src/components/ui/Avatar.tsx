'use client';

import { HTMLAttributes, forwardRef } from 'react';

interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  src?: string | null;
  alt?: string;
  fallback?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  shape?: 'circle' | 'square';
}

export const Avatar = forwardRef<HTMLDivElement, AvatarProps>(
  ({ className = '', src, alt, fallback, size = 'md', shape = 'circle', ...props }, ref) => {
    const sizes = {
      xs: 'h-6 w-6 text-xs',
      sm: 'h-8 w-8 text-sm',
      md: 'h-10 w-10 text-base',
      lg: 'h-12 w-12 text-lg',
      xl: 'h-16 w-16 text-xl',
      '2xl': 'h-24 w-24 text-2xl',
    };

    const shapes = {
      circle: 'rounded-full',
      square: 'rounded-xl',
    };

    const [imgError, setImgError] = useState(false);

    if (src && !imgError) {
      return (
        <div
          ref={ref}
          className={`${sizes[size]} ${shapes[shape]} overflow-hidden bg-space-100 dark:bg-space-800 ${className}`}
          {...props}
        >
          <img
            src={src}
            alt={alt || fallback || 'Avatar'}
            className="h-full w-full object-cover"
            onError={() => setImgError(true)}
          />
        </div>
      );
    }

    const initials = fallback
      ? fallback
          .split(' ')
          .map((n) => n[0])
          .join('')
          .toUpperCase()
          .slice(0, 2)
      : '?';

    const colorIndex = fallback
      ? fallback.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) % 10
      : 0;

    const colors = [
      'bg-accent-500',
      'bg-blue-500',
      'bg-green-500',
      'bg-purple-500',
      'bg-pink-500',
      'bg-indigo-500',
      'bg-teal-500',
      'bg-orange-500',
      'bg-cyan-500',
      'bg-red-500',
    ];

    return (
      <div
        ref={ref}
        className={`${sizes[size]} ${shapes[shape]} ${colors[colorIndex]} flex items-center justify-center font-medium text-white ${className}`}
        {...props}
      >
        {initials}
      </div>
    );
  }
);

Avatar.displayName = 'Avatar';

import { useState } from 'react';

export const AvatarGroup = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement> & { max?: number }>(
  ({ className = '', max = 5, children, ...props }, ref) => {
    const kids = Array.isArray(children) ? children : [children];
    const visible = kids.slice(0, max);
    const remaining = kids.length - max;

    return (
      <div ref={ref} className={`flex -space-x-2 ${className}`} {...props}>
        {visible.map((child, index) => (
          <span key={index} className="relative z-[{visible.length - index}]">
            {child}
          </span>
        ))}
        {remaining > 0 && (
          <span className="relative z-0">
            <div className="h-10 w-10 rounded-full bg-space-100 dark:bg-space-800 border-2 border-white dark:border-space-900 flex items-center justify-center text-sm font-medium text-space-500 dark:text-space-400">
              +{remaining}
            </div>
          </span>
        )}
      </div>
    );
  }
);
AvatarGroup.displayName = 'AvatarGroup';
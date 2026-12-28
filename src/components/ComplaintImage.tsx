import { useState } from 'react';
import { Building2 } from 'lucide-react';

interface ComplaintImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function ComplaintImage({ src, alt, className = '' }: ComplaintImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 bg-slate-100 text-slate-500 dark:bg-slate-800/80 dark:text-slate-400 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Building2 className="h-6 w-6 opacity-70" />
        <span className="max-w-[80%] truncate text-xs font-medium">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

import React from 'react';
import { ExternalLink } from 'lucide-react';
import { COMPANY_INFO } from '@/lib/constants';

interface FacebookLinkProps {
  variant?: 'navbar' | 'sidebar' | 'card' | 'compact';
  className?: string;
}

const FacebookGlyph: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M22 12.07C22 6.505 17.523 2 12 2S2 6.505 2 12.07c0 5.022 3.657 9.184 8.438 9.93v-7.03H7.898v-2.9h2.54V9.845c0-2.522 1.492-3.915 3.777-3.915 1.094 0 2.238.197 2.238.197v2.476h-1.26c-1.243 0-1.63.776-1.63 1.572v1.895h2.773l-.443 2.9h-2.33V22c4.78-.746 8.437-4.908 8.437-9.93Z" />
  </svg>
);

export const FacebookLink: React.FC<FacebookLinkProps> = ({
  variant = 'compact',
  className = ''
}) => {
  if (variant === 'navbar') {
    return (
      <a
        href={COMPANY_INFO.facebookPageUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={COMPANY_INFO.facebookLabelAr}
        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#1877F2]/15 hover:bg-[#1877F2] text-[#60a5fa] hover:text-white border border-[#1877F2]/30 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${className}`}
      >
        <FacebookGlyph className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden md:inline">فيسبوك</span>
      </a>
    );
  }

  if (variant === 'sidebar') {
    return (
      <a
        href={COMPANY_INFO.facebookPageUrl}
        target="_blank"
        rel="noopener noreferrer"
        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#1877F2]/10 hover:bg-[#1877F2] text-[#1877F2] hover:text-white border border-[#1877F2]/25 text-xs font-bold transition-all ${className}`}
      >
        <span className="flex items-center gap-2">
          <FacebookGlyph className="w-4 h-4 shrink-0" />
          <span>{COMPANY_INFO.facebookLabelAr}</span>
        </span>
        <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" />
      </a>
    );
  }

  return (
    <a
      href={COMPANY_INFO.facebookPageUrl}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white text-xs font-bold shadow-sm transition-colors ${className}`}
    >
      <FacebookGlyph className="w-4 h-4 shrink-0" />
      <span>{COMPANY_INFO.facebookLabelAr}</span>
      <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-90" />
    </a>
  );
};

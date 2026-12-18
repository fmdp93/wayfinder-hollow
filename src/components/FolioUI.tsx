import { X } from 'lucide-react';
import React from 'react';

export const BrassCornerFiligree: React.FC = () => (
  <>
    <svg
      viewBox="0 0 24 24"
      className="pointer-events-none absolute top-2 left-2 h-4 w-4 text-[#D9A13B]/55"
      aria-hidden="true"
    >
      <path
        d="M2 14V4a2 2 0 0 1 2-2h10M6 8V6h2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
    <svg
      viewBox="0 0 24 24"
      className="pointer-events-none absolute top-2 right-2 h-4 w-4 text-[#D9A13B]/55"
      aria-hidden="true"
    >
      <path
        d="M22 14V4a2 2 0 0 0-2-2H10M18 8V6h-2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
    <svg
      viewBox="0 0 24 24"
      className="pointer-events-none absolute bottom-2 left-2 h-4 w-4 text-[#D9A13B]/55"
      aria-hidden="true"
    >
      <path
        d="M2 10v10a2 2 0 0 0 2 2h10M6 16v2h2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
    <svg
      viewBox="0 0 24 24"
      className="pointer-events-none absolute bottom-2 right-2 h-4 w-4 text-[#D9A13B]/55"
      aria-hidden="true"
    >
      <path
        d="M22 10v10a2 2 0 0 1-2 2H10M18 16v2h-2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  </>
);

export const BrassDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`flex items-center gap-2.5 ${className}`} aria-hidden="true">
    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-[#D9A13B]/35 to-[#D9A13B]/55" />
    <span className="h-1.5 w-1.5 rotate-45 bg-[#D9A13B]/70 shrink-0" />
    <div className="h-px flex-1 bg-gradient-to-l from-transparent via-[#D9A13B]/35 to-[#D9A13B]/55" />
  </div>
);

interface FolioModalProps {
  titleId: string;
  title: string;
  subtitle?: React.ReactNode;
  maxWidthClass?: string;
  containerClassName?: string;
  headerRight?: React.ReactNode;
  onClose?: () => void;
  closeLabel?: string;
  nonBlocking?: boolean;
  children: React.ReactNode;
}

export const FolioModal: React.FC<FolioModalProps> = ({
  titleId,
  title,
  subtitle,
  maxWidthClass = 'max-w-3xl',
  containerClassName = 'p-4',
  headerRight,
  onClose,
  closeLabel = 'Close window',
  nonBlocking = false,
  children,
}) => (
  <div
    role="dialog"
    aria-modal={!nonBlocking}
    aria-labelledby={titleId}
    className={`absolute inset-0 z-30 flex items-center justify-center bg-[#0B0908]/74 backdrop-blur-[3px] ${containerClassName} ${
      nonBlocking ? 'pointer-events-none' : 'pointer-events-auto'
    }`}
  >
    <div
      className={`folio-surface relative w-full ${maxWidthClass} rounded-xl p-6 max-h-[90vh] overflow-y-auto`}
    >
      <BrassCornerFiligree />

      <div className="flex items-start justify-between gap-4 pb-3.5">
        <div className="min-w-0">
          <h2
            id={titleId}
            className="font-display text-xl font-semibold tracking-wide text-[#F2E9DA]"
          >
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1 text-xs text-[#A99B88] leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {headerRight}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#D9A13B]/25 bg-[#13100E]/80 text-[#C6B8A3] hover:border-[#F2C96B]/60 hover:text-[#F2E9DA] transition-colors duration-150"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <BrassDivider className="mb-4" />

      {children}
    </div>
  </div>
);

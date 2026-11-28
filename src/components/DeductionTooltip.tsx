import React, { useState, useRef, useEffect, useCallback, useId } from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle, Scale, Calculator } from 'lucide-react';
import { DeductionTooltipData } from '../utils/deductionTooltips';

const TOOLTIP_OPEN_EVENT = 'iraqi-payroll-deduction-tooltip-open';

interface DeductionTooltipProps {
  data: DeductionTooltipData;
  children: React.ReactNode;
  className?: string;
  showIcon?: boolean;
  iconOnly?: boolean;
}

const ACCENT_STYLES: Record<
  DeductionTooltipData['accent'],
  {
    badge: string;
    border: string;
    icon: string;
    formulaBg: string;
  }
> = {
  indigo: {
    badge:
      'bg-indigo-500/20 text-indigo-200 border-indigo-400/30',
    border: 'border-indigo-500/35',
    icon: 'text-indigo-300',
    formulaBg: 'bg-indigo-950/60 border-indigo-400/25 text-indigo-100',
  },
  teal: {
    badge:
      'bg-teal-500/20 text-teal-200 border-teal-400/30',
    border: 'border-teal-500/35',
    icon: 'text-teal-300',
    formulaBg: 'bg-teal-950/60 border-teal-400/25 text-teal-100',
  },
  amber: {
    badge:
      'bg-amber-500/20 text-amber-200 border-amber-400/30',
    border: 'border-amber-500/35',
    icon: 'text-amber-300',
    formulaBg: 'bg-amber-950/50 border-amber-400/25 text-amber-100',
  },
};

export const DeductionTooltip: React.FC<DeductionTooltipProps> = ({
  data,
  children,
  className = '',
  showIcon = true,
  iconOnly = false,
}) => {
  const tooltipId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top: number;
    left: number;
    placement: 'top' | 'bottom';
    arrowLeft: number;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const updatePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    if (!triggerEl) return;

    const rect = triggerEl.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const tooltipWidth = Math.min(340, viewportWidth - 24);
    const estimatedHeight = tooltipRef.current?.offsetHeight || 230;
    const gap = 10;

    let placement: 'top' | 'bottom' = 'top';
    let top = rect.top - estimatedHeight - gap;

    if (top < 12 && viewportHeight - rect.bottom > rect.top) {
      placement = 'bottom';
      top = rect.bottom + gap;
    } else if (top < 12) {
      top = 12;
    }

    const triggerCenterX = rect.left + rect.width / 2;
    let left = triggerCenterX - tooltipWidth / 2;
    left = Math.max(12, Math.min(left, viewportWidth - tooltipWidth - 12));

    const arrowLeft = Math.max(18, Math.min(triggerCenterX - left, tooltipWidth - 18));

    setCoords({ top, left, placement, arrowLeft });
  }, []);

  const openTooltip = useCallback(() => {
    clearCloseTimer();
    window.dispatchEvent(new CustomEvent(TOOLTIP_OPEN_EVENT, { detail: tooltipId }));
    setIsOpen(true);
  }, [clearCloseTimer, tooltipId]);

  const scheduleCloseTooltip = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
    }, 120);
  }, [clearCloseTimer]);

  useEffect(() => {
    const handleOtherOpen = (e: Event) => {
      const customEvent = e as CustomEvent<string>;
      if (customEvent.detail !== tooltipId) {
        clearCloseTimer();
        setIsOpen(false);
      }
    };
    window.addEventListener(TOOLTIP_OPEN_EVENT, handleOtherOpen);
    return () => window.removeEventListener(TOOLTIP_OPEN_EVENT, handleOtherOpen);
  }, [clearCloseTimer, tooltipId]);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();
    const rafId = window.requestAnimationFrame(updatePosition);

    const handleScrollOrResize = () => updatePosition();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current?.contains(target) ||
        tooltipRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleOutsideClick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen, updatePosition]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  const style = ACCENT_STYLES[data.accent];

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onMouseEnter={openTooltip}
        onMouseLeave={scheduleCloseTooltip}
        onFocus={openTooltip}
        onBlur={scheduleCloseTooltip}
        onClick={(e) => {
          e.stopPropagation();
          if (isOpen) {
            clearCloseTimer();
            setIsOpen(false);
          } else {
            openTooltip();
          }
        }}
        aria-label={`شرح قانونية ونسبة ${data.title}`}
        aria-expanded={isOpen}
        className={`inline-flex items-center gap-1 text-right cursor-help group focus:outline-hidden focus-visible:ring-2 focus-visible:ring-emerald-500/60 rounded-sm transition-colors ${className}`}
      >
        {!iconOnly && (
          <span className="border-b border-dashed border-slate-400/70 dark:border-slate-500/80 group-hover:border-emerald-600 dark:group-hover:border-emerald-400 group-hover:text-slate-900 dark:group-hover:text-slate-100 transition-colors print:border-none">
            {children}
          </span>
        )}
        {showIcon && (
          <HelpCircle className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 shrink-0 no-print transition-colors" />
        )}
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            role="tooltip"
            dir="rtl"
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleCloseTooltip}
            style={{
              position: 'fixed',
              top: coords ? `${coords.top}px` : '-9999px',
              left: coords ? `${coords.left}px` : '-9999px',
              width: 'min(340px, calc(100vw - 24px))',
              zIndex: 120,
            }}
            className={`no-print rounded-xl bg-slate-900/98 dark:bg-slate-800/98 text-slate-100 shadow-2xl border ${style.border} p-3.5 text-right backdrop-blur-md transition-opacity duration-150 ${
              coords ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {/* Arrow */}
            {coords && (
              <div
                style={{ left: `${coords.arrowLeft - 6}px` }}
                className={`absolute w-3 h-3 bg-slate-900 dark:bg-slate-800 rotate-45 border-slate-700 ${
                  coords.placement === 'top'
                    ? '-bottom-1.5 border-r border-b'
                    : '-top-1.5 border-l border-t'
                }`}
              />
            )}

            {/* Header */}
            <div className="flex items-start justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5">
                <Scale className={`w-4 h-4 shrink-0 ${style.icon}`} />
                <h5 className="text-xs font-extrabold text-white leading-snug">
                  {data.title}
                </h5>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${style.badge}`}
              >
                {data.rateBadge}
              </span>
            </div>

            {/* Legal Basis */}
            <div className="text-[10px] font-semibold text-emerald-300 mb-1.5 leading-relaxed">
              السند القانوني: {data.legalReference}
            </div>

            {/* Summary */}
            <p className="text-[11px] text-slate-300 leading-relaxed mb-2.5">
              {data.summary}
            </p>

            {/* Formula Box */}
            <div className={`rounded-lg border px-2.5 py-2 mb-2 ${style.formulaBg}`}>
              <div className="flex items-center gap-1 text-[10px] font-bold opacity-85 mb-0.5">
                <Calculator className="w-3 h-3 shrink-0" />
                <span>{data.formulaLabel}:</span>
              </div>
              <div className="font-mono text-[11px] font-bold leading-relaxed break-words" dir="rtl">
                {data.formulaValue}
              </div>
            </div>

            {/* Legal Rules Bullet List */}
            <ul className="space-y-1 text-[10px] text-slate-300/90 border-t border-slate-700/70 pt-2">
              {data.details.map((line, idx) => (
                <li key={idx} className="flex items-start gap-1.5 leading-relaxed">
                  <span className="text-emerald-400 mt-0.5 shrink-0">•</span>
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>,
          document.body
        )}
    </>
  );
};

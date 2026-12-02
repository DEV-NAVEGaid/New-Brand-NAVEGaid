import { useEffect, useRef, useState, useCallback } from "react";

/**
 * useAccordion Hook
 *
 * Provides peek-a-boo accordion behavior with pure CSS transitions.
 * Automatically calculates content height and handles resize events.
 *
 * @param options - Configuration options
 * @param options.isOpen - Whether accordion is open
 * @param options.onToggle - Callback when accordion toggles
 * @param options.duration - Animation duration in ms (default: 650)
 * @param options.easing - CSS easing function (default: 'ease-out')
 *
 * @returns Accordion state and props
 *
 * @example
 * ```tsx
 * const accordion = useAccordion({
 *   isOpen: isOpen,
 *   onToggle: () => setIsOpen(!isOpen),
 *   duration: 650,
 * });
 *
 * return (
 *   <div>
 *     <button {...accordion.buttonProps}>Toggle</button>
 *     <div ref={accordion.contentRef} {...accordion.contentProps}>
 *       Content here
 *     </div>
 *   </div>
 * );
 * ```
 */

export interface UseAccordionOptions {
  isOpen: boolean;
  onToggle?: () => void;
  duration?: number;
  easing?: string;
}

export interface UseAccordionReturn {
  contentRef: React.RefObject<HTMLDivElement | null>;
  buttonProps: {
    "aria-expanded": boolean;
    onClick: () => void;
  };
  contentProps: {
    "aria-hidden": boolean;
    style: React.CSSProperties;
  };
  iconRotation: string;
  recalculateHeight: () => void;
}

export function useAccordion({
  isOpen,
  onToggle,
  duration = 650,
  easing = "ease-out",
}: UseAccordionOptions): UseAccordionReturn {
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState<number>(0);

  // Calculate and update content height
  const recalculateHeight = useCallback(() => {
    if (contentRef.current) {
      const height = contentRef.current.scrollHeight;
      setContentHeight(height);
    }
  }, []);

  // Initial height calculation and ResizeObserver for dynamic content changes
  useEffect(() => {
    if (!contentRef.current) return;

    // Calculate initial height
    recalculateHeight();

    // ResizeObserver to detect content changes (images loading, dynamic content, etc.)
    const resizeObserver = new ResizeObserver(() => {
      recalculateHeight();
    });

    resizeObserver.observe(contentRef.current);

    return () => resizeObserver.disconnect();
  }, [isOpen, recalculateHeight]);

  // Debounced window resize handler (only when open)
  useEffect(() => {
    if (!isOpen) return;

    let timeoutId: NodeJS.Timeout;

    const handleResize = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        recalculateHeight();
      }, 150); // 150ms debounce
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      clearTimeout(timeoutId);
    };
  }, [isOpen, recalculateHeight]);

  // Button props with ARIA attributes
  const buttonProps = {
    "aria-expanded": isOpen,
    onClick: () => {
      if (onToggle) {
        onToggle();
      }
    },
  };

  // Content props with inline styles for CSS transitions
  const contentProps = {
    "aria-hidden": !isOpen,
    style: {
      maxHeight: isOpen ? `${contentHeight}px` : "0px",
      transition: `max-height ${Math.min(duration, Math.max(100, contentHeight * 1.5))}ms ${easing}`,
      overflow: "hidden" as const,
      willChange: isOpen ? "max-height" : "auto" as const,
    },
  };

  // Icon rotation value (for CSS transform)
  // Common patterns: 90deg for right chevron, 180deg for down chevron
  const iconRotation = isOpen ? "rotate(90deg)" : "rotate(0deg)";

  return {
    contentRef,
    buttonProps,
    contentProps,
    iconRotation,
    recalculateHeight,
  };
}

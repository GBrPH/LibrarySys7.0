import { useEffect, useRef } from "react";

const FOCUSABLE_SELECTORS = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
].join(", ");

export function useFocusTrap(isOpen, onClose, containerRef) {
    const previousFocusRef = useRef(null);
    const onCloseRef = useRef(onClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        if (!isOpen) return;

        // Save the element that triggered the modal
        previousFocusRef.current = document.activeElement;

        // Lock background page scroll on mobile and desktop
        const originalOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        const container = containerRef.current;
        if (container) {
            const focusables = container.querySelectorAll(FOCUSABLE_SELECTORS);
            if (focusables.length > 0) {
                focusables[0].focus();
            } else {
                container.focus();
            }
        }

        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                e.preventDefault();
                onCloseRef.current?.();
                return;
            }

            if (e.key !== "Tab" || !containerRef.current) return;

            const focusables = Array.from(
                containerRef.current.querySelectorAll(FOCUSABLE_SELECTORS)
            );

            if (focusables.length === 0) {
                e.preventDefault();
                return;
            }

            const first = focusables[0];
            const last = focusables[focusables.length - 1];

            if (e.shiftKey) {
                if (
                    document.activeElement === first ||
                    !containerRef.current.contains(document.activeElement)
                ) {
                    e.preventDefault();
                    last.focus();
                }
            } else {
                if (
                    document.activeElement === last ||
                    !containerRef.current.contains(document.activeElement)
                ) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };

        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("keydown", handleKeyDown);
            document.body.style.overflow = originalOverflow;

            // Return focus to the trigger button
            if (previousFocusRef.current && typeof previousFocusRef.current.focus === "function") {
                previousFocusRef.current.focus();
            }
        };
    }, [isOpen, containerRef]);
}
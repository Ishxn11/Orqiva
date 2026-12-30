import { useEffect } from "react";
import { AlertTriangle, Loader2, X } from "lucide-react";

function ConfirmModal({
    open,
    title = "Are you sure?",
    message = "This action cannot be undone.",
    confirmLabel = "Delete",
    cancelLabel = "Cancel",
    loading = false,
    onConfirm,
    onCancel
}) {
    useEffect(() => {
        if (!open) return;
        function handleKeyDown(e) {
            if (e.key === "Escape" && !loading) onCancel?.();
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [open, loading, onCancel]);

    if (!open) return null;

    return (
        <div
            className="orq-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-[2px]"
            onClick={() => {
                if (!loading) onCancel?.();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                className="orq-modal-in w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-500/25 bg-red-500/10 text-red-600 dark:text-red-400">
                            <AlertTriangle className="h-4 w-4" />
                        </div>
                        <h3 className="text-base font-semibold text-zinc-950 dark:text-white">
                            {title}
                        </h3>
                    </div>

                    <button
                        type="button"
                        disabled={loading}
                        onClick={onCancel}
                        aria-label="Close modal"
                        className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50 dark:hover:bg-zinc-800 dark:hover:text-white"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {message}
                </p>

                <div className="mt-6 flex justify-end gap-2.5">
                    <button
                        type="button"
                        disabled={loading}
                        onClick={onCancel}
                        className="orq-press cursor-pointer rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                        {cancelLabel}
                    </button>

                    <button
                        type="button"
                        disabled={loading}
                        onClick={onConfirm}
                        className="orq-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
                    >
                        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        {loading ? "Deleting..." : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

export default ConfirmModal;

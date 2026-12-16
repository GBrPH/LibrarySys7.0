import { useRef } from "react";
import { useFocusTrap } from "../hooks/useFocusTrap";

export default function BorrowersModal({
    isOpen,
    onClose,
    bookTitle = "",
    borrowers = [],
    loading = false,
    onMarkReturned,
}) {
    const modalRef = useRef(null);
    useFocusTrap(isOpen, onClose, modalRef);

    if (!isOpen) return null;

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={onClose}
        >
            <div
                ref={modalRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="borrowers-modal-title"
                tabIndex={-1}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-xl bg-white shadow-2xl overflow-hidden"
            >
                {/* Header */}
                <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
                    <h2
                        id="borrowers-modal-title"
                        className="text-lg font-bold text-slate-900 truncate"
                    >
                        {bookTitle ? `Borrowers — ${bookTitle}` : "Borrowers"}
                    </h2>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close borrowers modal"
                        className="rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    >
                        <svg
                            className="h-5 w-5"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            aria-hidden="true"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Body */}
                <div className="overflow-y-auto p-5">
                    {loading ? (
                        <p role="status" className="text-sm text-slate-600">
                            Loading borrowers...
                        </p>
                    ) : borrowers.length === 0 ? (
                        <p className="text-sm text-slate-600">
                            No active borrowers found for this book.
                        </p>
                    ) : (
                        <div className="table-scroll">
                            <table className="w-full text-left text-sm border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-200 text-slate-600">
                                        <th scope="col" className="py-2 pr-4 font-semibold">
                                            Borrower
                                        </th>
                                        <th scope="col" className="py-2 pr-4 font-semibold">
                                            Due Date
                                        </th>
                                        <th scope="col" className="py-2 pr-4 font-semibold">
                                            Status
                                        </th>
                                        {onMarkReturned && (
                                            <th scope="col" className="py-2 text-right font-semibold">
                                                Action
                                            </th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {borrowers.map((item) => (
                                        <tr key={item.id}>
                                            <td className="py-3 pr-4 font-medium text-slate-900">
                                                {item.fullName || item.username}
                                            </td>
                                            <td className="py-3 pr-4 text-slate-700 whitespace-nowrap">
                                                {item.dueDate
                                                    ? new Date(item.dueDate).toLocaleDateString()
                                                    : "—"}
                                            </td>
                                            <td className="py-3 pr-4 whitespace-nowrap">
                                                <span
                                                    className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${item.isOverdue
                                                            ? "bg-red-100 text-red-800"
                                                            : "bg-blue-100 text-blue-800"
                                                        }`}
                                                >
                                                    {item.isOverdue ? "Overdue" : "Borrowed"}
                                                </span>
                                            </td>
                                            {onMarkReturned && (
                                                <td className="py-3 text-right whitespace-nowrap">
                                                    <button
                                                        type="button"
                                                        onClick={() => onMarkReturned(item.id)}
                                                        aria-label={`Mark book returned for ${item.fullName || item.username}`}
                                                        className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                                                    >
                                                        Return
                                                    </button>
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="flex justify-end border-t border-slate-200 px-5 py-3 bg-slate-50">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-md bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-900"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
}
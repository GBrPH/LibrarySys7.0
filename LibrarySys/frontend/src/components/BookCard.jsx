export default function BookCard({
    book,
    isLibrarian = false,
    onOpenDetails,
    onOpenBorrowers,
    onEdit,
    onDelete,
}) {
    const handleCardClick = (e) => {
        // Do not open card details if the user clicked an inner button/link
        if (e.target.closest("button, a")) return;

        // Do not open card details if the user selected text to copy (Test 6)
        const selectedText = window.getSelection()?.toString().trim();
        if (selectedText) return;

        onOpenDetails(book);
    };

    const handleKeyDown = (e) => {
        // Only trigger when the card container itself has focus, not inner buttons
        if (e.target !== e.currentTarget) return;

        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onOpenDetails(book);
        }
    };

    return (
        <article
            role="button"
            tabIndex={0}
            aria-label={`View details for ${book.title} by ${book.author}`}
            onClick={handleCardClick}
            onKeyDown={handleKeyDown}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-blue-400 transition-colors cursor-pointer select-text"
        >
            <div>
                <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-slate-900 select-text break-words">
                        {book.title}
                    </h3>
                    <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${book.availableCopies > 0
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                    >
                        {book.availableCopies > 0 ? "Available" : "Checked Out"}
                    </span>
                </div>

                <p className="mt-1 text-sm text-slate-600 select-text">{book.author}</p>
                {book.category && (
                    <p className="mt-1 text-xs text-slate-500 select-text">{book.category}</p>
                )}
            </div>

            {/* Action Row with Screen-Reader Labels */}
            <div className="mt-4 flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                {isLibrarian && onOpenBorrowers && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onOpenBorrowers(book);
                        }}
                        aria-label={`View borrowers for ${book.title}`}
                        className="rounded-md bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-200"
                    >
                        Borrowers
                    </button>
                )}

                {isLibrarian && onEdit && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onEdit(book);
                        }}
                        aria-label={`Edit ${book.title}`}
                        className="rounded-md p-2 text-blue-700 hover:bg-blue-50"
                    >
                        <svg
                            className="h-4 w-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                            />
                        </svg>
                    </button>
                )}

                {isLibrarian && onDelete && (
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            onDelete(book);
                        }}
                        aria-label={`Delete ${book.title}`}
                        className="rounded-md p-2 text-red-700 hover:bg-red-50"
                    >
                        <svg
                            className="h-4 w-4"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            aria-hidden="true"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M9 7h6m-7 0V5a1 1 0 011-1h4a1 1 0 011 1v2"
                            />
                        </svg>
                    </button>
                )}
            </div>
        </article>
    );
}
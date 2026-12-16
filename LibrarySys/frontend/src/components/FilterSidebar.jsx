import { useState } from "react";

export default function FilterSidebar({
    search,
    onSearchChange,
    category,
    onCategoryChange,
    availability,
    onAvailabilityChange,
    categories = ["Fiction", "Non-Fiction", "Science", "History", "Technology"],
    onReset,
}) {
    const [mobileOpen, setMobileOpen] = useState(false);

    return (
        <aside
            aria-label="Book filters"
            className="w-full md:w-64 shrink-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
        >
            <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">Filter Books</h2>

                <div className="flex items-center gap-1">
                    <button
                        type="button"
                        onClick={onReset}
                        aria-label="Reset all book filters"
                        className="rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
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
                                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                            />
                        </svg>
                    </button>

                    <button
                        type="button"
                        className="md:hidden rounded-md px-2.5 py-1 text-sm font-medium text-blue-700 hover:bg-blue-50"
                        aria-expanded={mobileOpen}
                        aria-controls="book-filter-controls"
                        aria-label={mobileOpen ? "Hide book filters" : "Show book filters"}
                        onClick={() => setMobileOpen((prev) => !prev)}
                    >
                        {mobileOpen ? "Hide" : "Show"}
                    </button>
                </div>
            </div>

            <div
                id="book-filter-controls"
                className={`${mobileOpen ? "mt-4 block" : "hidden"} md:mt-4 md:block space-y-4`}
            >
                <div>
                    <label
                        htmlFor="filter-search-books"
                        className="block text-sm font-medium text-slate-700 mb-1"
                    >
                        Search by title or author
                    </label>
                    <input
                        id="filter-search-books"
                        type="search"
                        value={search}
                        onChange={(e) => onSearchChange(e.target.value)}
                        placeholder="Search books..."
                        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                </div>

                <div>
                    <label
                        htmlFor="filter-book-category"
                        className="block text-sm font-medium text-slate-700 mb-1"
                    >
                        Category
                    </label>
                    <select
                        id="filter-book-category"
                        value={category}
                        onChange={(e) => onCategoryChange(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                        <option value="">All categories</option>
                        {categories.map((cat) => (
                            <option key={cat} value={cat}>
                                {cat}
                            </option>
                        ))}
                    </select>
                </div>

                <div>
                    <label
                        htmlFor="filter-book-availability"
                        className="block text-sm font-medium text-slate-700 mb-1"
                    >
                        Availability
                    </label>
                    <select
                        id="filter-book-availability"
                        value={availability}
                        onChange={(e) => onAvailabilityChange(e.target.value)}
                        className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                    >
                        <option value="all">All books</option>
                        <option value="available">Available only</option>
                        <option value="borrowed">Checked out only</option>
                    </select>
                </div>
            </div>
        </aside>
    );
}
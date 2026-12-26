import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import Navbar from "../Navbar";
import LoadingSpinner from "../components/LoadingSpinner";
import "bootstrap/dist/css/bootstrap.min.css";

function MyBooks() {
    const navigate = useNavigate();
    const [myBooks, setMyBooks] = useState([]);
    const [recentlyRead, setRecentlyRead] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [actionAlert, setActionAlert] = useState({ text: "", type: "success" });
    const [returningId, setReturningId] = useState(null);
    const [borrowingId, setBorrowingId] = useState(null);
    const [viewMode, setViewMode] = useState("grid");
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
    const [showAllRecent, setShowAllRecent] = useState(false);

    const [filters, setFilters] = useState({
        status: "All",
        type: "All",
        author: "",
        search: "",
        sort: "Due Soonest"
    });

    const [currentPage, setCurrentPage] = useState(1);
    const pageSize = 9;

    const getUserIdFromToken = (token) => {
        try {
            const base64Url = token.split(".")[1];
            const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
            const jsonPayload = decodeURIComponent(
                atob(base64)
                    .split("")
                    .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
                    .join("")
            );
            const decoded = JSON.parse(jsonPayload);
            return (
                decoded.id ||
                decoded.Id ||
                decoded["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/nameidentifier"] ||
                null
            );
        } catch {
            return null;
        }
    };

    const fetchMyBooks = useCallback(async () => {
        setIsLoading(true);
        const token = (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim();
        const storedUsername = (localStorage.getItem("username") || sessionStorage.getItem("username"))?.trim();

        if (!token || !storedUsername) {
            navigate("/login");
            return;
        }

        const userId = getUserIdFromToken(token);
        const headers = { Authorization: `Bearer ${token}` };
        const baseUrl = process.env.REACT_APP_API_URL || "";

        try {
            const logsUrl = userId
                ? `${baseUrl}/api/BorrowingLog/LogOfUser/${userId}`
                : `${baseUrl}/api/BorrowingLog/GetAllLog`;

            const [logsRes, booksRes] = await Promise.all([
                axios.get(logsUrl, { headers }),
                axios.get(`${baseUrl}/api/Book/GetAllBooks`, { headers })
            ]);

            const rawLogs = Array.isArray(logsRes.data)
                ? logsRes.data
                : logsRes.data?.$values || [];
            const rawBooks = Array.isArray(booksRes.data)
                ? booksRes.data
                : booksRes.data?.$values || booksRes.data?.books || [];

            const bookMap = {};
            rawBooks.forEach((b) => {
                const id = b.id || b.Id;
                if (id) bookMap[id] = b;
            });

            const now = new Date();
            const userLogs = rawLogs.filter((log) => {
                const logUser = (log.username || log.Username || "").toLowerCase();
                return userId ? true : logUser === storedUsername.toLowerCase();
            });

            const activeBorrows = userLogs
                .filter((log) => {
                    const ret = log.returnDate || log.ReturnDate;
                    return !ret || String(ret).startsWith("0001");
                })
                .map((log) => {
                    const bookId = log.bookId || log.BookId;
                    const bookInfo = bookMap[bookId] || {};

                    const borrowRaw = log.borrowDate || log.BorrowDate;
                    const borrowDate = borrowRaw ? new Date(borrowRaw) : new Date();

                    const dueRaw = log.dueDate || log.DueDate;
                    const hasValidDue = dueRaw && !String(dueRaw).startsWith("0001");
                    const dueDate = hasValidDue
                        ? new Date(dueRaw)
                        : new Date(borrowDate.getTime() + 14 * 24 * 60 * 60 * 1000);

                    const diffMs = dueDate.getTime() - now.getTime();
                    const daysDiff = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
                    const isOverdue = Boolean(log.isOverdue || log.IsOverdue) || daysDiff < 0;

                    return {
                        logId: log.id || log.Id,
                        bookId,
                        title: log.bookTitle || log.BookTitle || bookInfo.title || bookInfo.Title || "Untitled",
                        author: bookInfo.author || bookInfo.Author || "Unknown Author",
                        type: bookInfo.type || bookInfo.Type || "Physical Book",
                        borrowDate,
                        dueDate,
                        daysDiff,
                        isOverdue
                    };
                });

            // Build Recently Read list from returned logs (most recent return first, deduplicated by book)
            const returnedSorted = userLogs
                .filter((log) => {
                    const ret = log.returnDate || log.ReturnDate;
                    return Boolean(ret && !String(ret).startsWith("0001"));
                })
                .map((log) => {
                    const bookId = log.bookId || log.BookId;
                    const bookInfo = bookMap[bookId] || {};
                    const borrowRaw = log.borrowDate || log.BorrowDate;
                    const returnRaw = log.returnDate || log.ReturnDate;

                    const copiesRaw =
                        bookInfo.availableCopies ??
                        bookInfo.AvailableCopies ??
                        bookInfo.quantity ??
                        bookInfo.Quantity;
                    const isOutOfStock = typeof copiesRaw === "number" && copiesRaw <= 0;

                    return {
                        logId: log.id || log.Id,
                        bookId,
                        title: log.bookTitle || log.BookTitle || bookInfo.title || bookInfo.Title || "Untitled",
                        author: bookInfo.author || bookInfo.Author || "Unknown Author",
                        type: bookInfo.type || bookInfo.Type || "Physical Book",
                        borrowDate: borrowRaw ? new Date(borrowRaw) : null,
                        returnDate: new Date(returnRaw),
                        isOutOfStock
                    };
                })
                .sort((a, b) => b.returnDate - a.returnDate);

            const seenBooks = new Map();
            returnedSorted.forEach((entry) => {
                const key = entry.bookId ?? entry.title.toLowerCase();
                if (!seenBooks.has(key)) {
                    seenBooks.set(key, { ...entry, timesRead: 1 });
                } else {
                    const existing = seenBooks.get(key);
                    existing.timesRead += 1;
                }
            });

            setMyBooks(activeBorrows);
            setRecentlyRead(Array.from(seenBooks.values()));
        } catch (err) {
            console.error("Error fetching borrowed books:", err);
            setActionAlert({ text: "Failed to load your borrowed books.", type: "danger" });
        } finally {
            setIsLoading(false);
        }
    }, [navigate]);

    useEffect(() => {
        fetchMyBooks();
    }, [fetchMyBooks]);

    useEffect(() => {
        setCurrentPage(1);
    }, [filters]);

    const activeBookIds = useMemo(
        () => new Set(myBooks.map((b) => b.bookId)),
        [myBooks]
    );

    const handleReturn = async (bookId) => {
        setReturningId(bookId);
        setActionAlert({ text: "", type: "success" });

        const token = (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim();
        const storedUsername = (localStorage.getItem("username") || sessionStorage.getItem("username"))?.trim();

        if (!token || !storedUsername) {
            setActionAlert({ text: "Session missing. Please log in again.", type: "danger" });
            setReturningId(null);
            return;
        }

        try {
            const baseUrl = process.env.REACT_APP_API_URL || "";
            const res = await axios.post(
                `${baseUrl}/api/Borrow/ReturnBook`,
                { bookId, username: storedUsername },
                { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
            );

            setActionAlert({
                text: res.data?.message || "Book returned! It is now listed under Recently Read below.",
                type: "success"
            });
            fetchMyBooks();
        } catch (err) {
            setActionAlert({
                text: err.response?.data?.message || "Failed to return book.",
                type: "danger"
            });
        } finally {
            setReturningId(null);
        }
    };

    const handleReadAgain = async (bookId) => {
        if (myBooks.length >= 5) {
            setActionAlert({
                text: "You have reached the maximum limit of 5 borrowed books. Return a book first to read this again.",
                type: "danger"
            });
            return;
        }

        setBorrowingId(bookId);
        setActionAlert({ text: "", type: "success" });

        const token = (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim();
        const storedUsername = (localStorage.getItem("username") || sessionStorage.getItem("username"))?.trim();

        if (!token || !storedUsername) {
            setActionAlert({ text: "Session missing. Please log in again.", type: "danger" });
            setBorrowingId(null);
            return;
        }

        try {
            const baseUrl = process.env.REACT_APP_API_URL || "";
            const res = await axios.post(
                `${baseUrl}/api/Borrow/BorrowBook`,
                { bookId, username: storedUsername },
                { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
            );

            setActionAlert({
                text: res.data?.message || "Book borrowed again! Check your active loans above.",
                type: "success"
            });
            fetchMyBooks();
        } catch (err) {
            setActionAlert({
                text: err.response?.data?.message || "Unable to borrow this book again right now.",
                type: "danger"
            });
        } finally {
            setBorrowingId(null);
        }
    };

    const formatDate = (dateObj) =>
        dateObj
            ? dateObj.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
            : "—";

    const filteredBooks = useMemo(() => {
        const list = myBooks.filter((item) => {
            if (filters.status === "Borrowed" && item.isOverdue) return false;
            if (filters.status === "Overdue" && !item.isOverdue) return false;
            if (filters.type !== "All" && item.type !== filters.type) return false;
            if (filters.author && !item.author.toLowerCase().includes(filters.author.toLowerCase())) return false;

            if (filters.search) {
                const q = filters.search.toLowerCase();
                if (!item.title.toLowerCase().includes(q) && !item.author.toLowerCase().includes(q)) {
                    return false;
                }
            }
            return true;
        });

        if (filters.sort === "Due Soonest") {
            list.sort((a, b) => a.dueDate - b.dueDate);
        } else if (filters.sort === "Recently Borrowed") {
            list.sort((a, b) => b.borrowDate - a.borrowDate);
        } else if (filters.sort === "Title (A–Z)") {
            list.sort((a, b) => a.title.localeCompare(b.title));
        } else if (filters.sort === "Title (Z–A)") {
            list.sort((a, b) => b.title.localeCompare(a.title));
        }
        return list;
    }, [myBooks, filters]);

    const visibleRecentlyRead = showAllRecent ? recentlyRead : recentlyRead.slice(0, 6);

    const totalPages = Math.max(1, Math.ceil(filteredBooks.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const paginatedBooks = filteredBooks.slice((safePage - 1) * pageSize, safePage * pageSize);

    return (
        <div className="p-0 min-vh-100">
            <Navbar activePage="my-books" />

            <main id="main-content" className="container-fluid py-3 py-md-4 px-3 px-md-4">
                <div className="row g-3 g-md-4 align-items-start">
                    {/* Left Filter Sidebar */}
                    <div className="col-12 col-md-3 col-lg-2">
                        <aside
                            aria-label="My books filters"
                            className="p-3 p-md-4 glass-panel filter-sidebar border-0 shadow text-start"
                        >
                            <div className="d-flex align-items-center justify-content-between mb-md-3">
                                <h2 className="h6 fw-bold mb-0">My Book Filters</h2>
                                <button
                                    type="button"
                                    className="btn btn-outline-primary btn-sm d-md-none"
                                    aria-expanded={mobileFiltersOpen}
                                    aria-controls="mybooks-filter-fields"
                                    onClick={() => setMobileFiltersOpen((prev) => !prev)}
                                >
                                    {mobileFiltersOpen ? "Hide" : "Show"}
                                </button>
                            </div>

                            <div
                                id="mybooks-filter-fields"
                                className={`${mobileFiltersOpen ? "d-block mt-3" : "d-none"} d-md-block`}
                            >
                                <div className="mb-3">
                                    <label htmlFor="mybooks-filter-status" className="form-label small fw-bold">
                                        STATUS
                                    </label>
                                    <select
                                        id="mybooks-filter-status"
                                        className="form-select"
                                        value={filters.status}
                                        onChange={(e) => setFilters({ ...filters, status: e.target.value })}
                                    >
                                        <option value="All">All</option>
                                        <option value="Borrowed">Borrowed</option>
                                        <option value="Overdue">Overdue</option>
                                    </select>
                                </div>

                                <div className="mb-3">
                                    <label htmlFor="mybooks-filter-type" className="form-label small fw-bold">
                                        TYPE
                                    </label>
                                    <select
                                        id="mybooks-filter-type"
                                        className="form-select"
                                        value={filters.type}
                                        onChange={(e) => setFilters({ ...filters, type: e.target.value })}
                                    >
                                        <option value="All">All</option>
                                        <option value="Physical Book">Physical Book</option>
                                        <option value="eBook">eBook</option>
                                        <option value="Journal">Journal</option>
                                    </select>
                                </div>

                                <div className="mb-3">
                                    <label htmlFor="mybooks-filter-author" className="form-label small fw-bold">
                                        AUTHOR
                                    </label>
                                    <input
                                        id="mybooks-filter-author"
                                        type="text"
                                        className="form-control"
                                        placeholder="Filter by Author"
                                        value={filters.author}
                                        onChange={(e) => setFilters({ ...filters, author: e.target.value })}
                                    />
                                </div>

                                <div className="mb-3">
                                    <label htmlFor="mybooks-filter-sort" className="form-label small fw-bold">
                                        SORT ORDER
                                    </label>
                                    <select
                                        id="mybooks-filter-sort"
                                        className="form-select"
                                        value={filters.sort}
                                        onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
                                    >
                                        <option value="Due Soonest">Due Soonest</option>
                                        <option value="Recently Borrowed">Recently Borrowed</option>
                                        <option value="Title (A–Z)">Title (A–Z)</option>
                                        <option value="Title (Z–A)">Title (Z–A)</option>
                                    </select>
                                </div>

                                <button
                                    type="button"
                                    className="btn btn-primary w-100 mt-1"
                                    onClick={() =>
                                        setFilters({
                                            status: "All",
                                            type: "All",
                                            author: "",
                                            search: "",
                                            sort: "Due Soonest"
                                        })
                                    }
                                >
                                    Reset Filters
                                </button>
                            </div>
                        </aside>
                    </div>

                    {/* Main Content */}
                    <div className="col-12 col-md-9 col-lg-10 d-flex flex-column">
                        {/* Header Bar */}
                        <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center justify-content-between mb-4 gap-3">
                            <div className="d-flex align-items-center justify-content-between gap-2 order-1">
                                <h1 className="h5 fw-bold mb-0 text-white">
                                    My Books{" "}
                                    <span className="text-white-50 fw-normal">
                                        ({myBooks.length} / 5 borrowed)
                                    </span>
                                </h1>

                                <div className="btn-group btn-group-sm d-lg-none" role="group" aria-label="Layout view">
                                    <button
                                        type="button"
                                        className={`btn ${viewMode === "grid" ? "btn-light" : "btn-outline-light"}`}
                                        onClick={() => setViewMode("grid")}
                                        title="Grid View"
                                        aria-label="Grid view"
                                        aria-pressed={viewMode === "grid"}
                                    >
                                        <span aria-hidden="true">&#9632;</span>
                                    </button>
                                    <button
                                        type="button"
                                        className={`btn ${viewMode === "list" ? "btn-light" : "btn-outline-light"}`}
                                        onClick={() => setViewMode("list")}
                                        title="List View"
                                        aria-label="List view"
                                        aria-pressed={viewMode === "list"}
                                    >
                                        <span aria-hidden="true">&#9776;</span>
                                    </button>
                                </div>
                            </div>

                            <div className="flex-grow-1 order-2" style={{ maxWidth: "440px" }}>
                                <label htmlFor="mybooks-search-input" className="visually-hidden">
                                    Search borrowed books by title or author
                                </label>
                                <input
                                    id="mybooks-search-input"
                                    type="search"
                                    className="form-control bg-white text-dark border-0"
                                    placeholder="Search title or author..."
                                    value={filters.search}
                                    onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                                />
                            </div>

                            <div className="d-none d-lg-flex align-items-center gap-2 order-3">
                                <div className="btn-group" role="group" aria-label="Layout view">
                                    <button
                                        type="button"
                                        className={`btn ${viewMode === "grid" ? "btn-light" : "btn-outline-light"}`}
                                        onClick={() => setViewMode("grid")}
                                        title="Grid View"
                                        aria-label="Grid view"
                                        aria-pressed={viewMode === "grid"}
                                    >
                                        <span aria-hidden="true">&#9632;</span>
                                    </button>
                                    <button
                                        type="button"
                                        className={`btn ${viewMode === "list" ? "btn-light" : "btn-outline-light"}`}
                                        onClick={() => setViewMode("list")}
                                        title="List View"
                                        aria-label="List view"
                                        aria-pressed={viewMode === "list"}
                                    >
                                        <span aria-hidden="true">&#9776;</span>
                                    </button>
                                </div>
                            </div>
                        </div>

                        {actionAlert.text && (
                            <div
                                className={`alert alert-${actionAlert.type} alert-dismissible fade show`}
                                role="alert"
                            >
                                {actionAlert.text}
                                <button
                                    type="button"
                                    className="btn-close"
                                    aria-label="Close alert"
                                    onClick={() => setActionAlert({ text: "", type: "success" })}
                                ></button>
                            </div>
                        )}

                        {/* Active Borrowed Books */}
                        {isLoading ? (
                            <div className="card border-0 shadow glass-panel" style={{ borderRadius: "16px" }}>
                                <div className="card-body p-5 d-flex justify-content-center">
                                    <LoadingSpinner />
                                </div>
                            </div>
                        ) : viewMode === "grid" ? (
                            <div className="row g-3 g-md-4">
                                {paginatedBooks.map((item) => {
                                    const overdueDays = Math.abs(item.daysDiff);
                                    const dueText = item.isOverdue
                                        ? `${overdueDays} ${overdueDays === 1 ? "day" : "days"} overdue`
                                        : item.daysDiff === 0
                                            ? "Due today"
                                            : `${item.daysDiff} ${item.daysDiff === 1 ? "day" : "days"} left`;

                                    return (
                                        <div className="col-12 col-md-6 col-xl-4 d-flex" key={item.logId}>
                                            <div
                                                className="card h-100 w-100 border-0 shadow-sm p-3 position-relative glass-panel d-flex flex-column justify-content-between text-start"
                                                style={{ borderRadius: "16px", cursor: "pointer" }}
                                                onClick={() => navigate(`/books/details/${item.bookId}`)}
                                            >
                                                <div>
                                                    <div className="d-flex justify-content-between align-items-start mb-2 gap-2">
                                                        <span
                                                            className={`badge ${item.type === "eBook"
                                                                    ? "bg-info"
                                                                    : item.type === "Journal"
                                                                        ? "bg-danger"
                                                                        : "bg-primary"
                                                                }`}
                                                        >
                                                            {item.type}
                                                        </span>
                                                        <span
                                                            className={`badge ${item.isOverdue ? "bg-danger" : "bg-success"
                                                                }`}
                                                        >
                                                            {item.isOverdue ? "Overdue" : "Borrowed"}
                                                        </span>
                                                    </div>

                                                    <h2
                                                        className="h5 fw-bold text-dark mt-2 mb-1 text-truncate"
                                                        title={item.title}
                                                    >
                                                        {item.title}
                                                    </h2>
                                                    <p className="opacity-75 small mb-3 text-truncate">
                                                        by {item.author}
                                                    </p>

                                                    <div className="small text-dark opacity-75 mb-3">
                                                        <div>Borrowed on: {formatDate(item.borrowDate)}</div>
                                                        <div>
                                                            Due on: {formatDate(item.dueDate)}{" "}
                                                            <span
                                                                className={
                                                                    item.isOverdue
                                                                        ? "text-danger fw-semibold"
                                                                        : "fw-semibold"
                                                                }
                                                            >
                                                                ({dueText})
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div
                                                    className="d-flex justify-content-between align-items-center mt-auto pt-3 border-top flex-nowrap gap-2"
                                                    style={{ borderColor: "rgba(30, 41, 59, 0.15)" }}
                                                >
                                                    <span
                                                        className={`fw-semibold small text-nowrap ${item.isOverdue ? "text-danger" : "opacity-75"
                                                            }`}
                                                    >
                                                        {dueText}
                                                    </span>

                                                    <div className="d-flex align-items-center gap-1 flex-nowrap">
                                                        <Link
                                                            to={`/books/details/${item.bookId}`}
                                                            className="btn btn-outline-primary btn-sm px-2 bg-white text-nowrap"
                                                            style={{ borderRadius: "8px" }}
                                                            onClick={(e) => e.stopPropagation()}
                                                        >
                                                            Details
                                                        </Link>

                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleReturn(item.bookId);
                                                            }}
                                                            disabled={returningId === item.bookId}
                                                            className="btn btn-primary btn-sm px-2 text-nowrap"
                                                            style={{ borderRadius: "8px" }}
                                                        >
                                                            {returningId === item.bookId ? "..." : "Return"}
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}

                                {filteredBooks.length === 0 && (
                                    <div className="col-12 text-center text-white py-4">
                                        <p className="mb-3">
                                            {myBooks.length === 0
                                                ? recentlyRead.length > 0
                                                    ? "You have no currently borrowed books. Pick a new book or re-read one below."
                                                    : "You haven't borrowed any books yet."
                                                : "No borrowed books match your filters."}
                                        </p>
                                        {myBooks.length === 0 && (
                                            <Link to="/books" className="btn btn-primary px-4">
                                                Browse Books
                                            </Link>
                                        )}
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="card border-0 shadow glass-panel text-start" style={{ borderRadius: "16px" }}>
                                <div className="card-body p-3 p-md-4">
                                    <div className="table-responsive">
                                        <table className="table table-hover align-middle mb-0">
                                            <thead>
                                                <tr className="small fw-bold text-nowrap">
                                                    <th scope="col" style={{ minWidth: "180px" }}>TITLE</th>
                                                    <th scope="col" style={{ minWidth: "140px" }}>AUTHOR</th>
                                                    <th scope="col">TYPE</th>
                                                    <th scope="col" style={{ minWidth: "110px" }}>BORROWED</th>
                                                    <th scope="col" style={{ minWidth: "110px" }}>DUE DATE</th>
                                                    <th scope="col">STATUS</th>
                                                    <th scope="col" style={{ minWidth: "150px" }}>ACTIONS</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {paginatedBooks.map((item) => (
                                                    <tr key={item.logId}>
                                                        <td className="fw-bold text-dark">{item.title}</td>
                                                        <td>{item.author}</td>
                                                        <td className="text-nowrap">
                                                            <span className="badge bg-light text-dark border">
                                                                {item.type}
                                                            </span>
                                                        </td>
                                                        <td className="text-nowrap">{formatDate(item.borrowDate)}</td>
                                                        <td className="text-nowrap">{formatDate(item.dueDate)}</td>
                                                        <td className="text-nowrap">
                                                            <span
                                                                className={`badge ${item.isOverdue ? "bg-danger" : "bg-success"
                                                                    }`}
                                                            >
                                                                {item.isOverdue ? "Overdue" : "Borrowed"}
                                                            </span>
                                                        </td>
                                                        <td className="text-nowrap">
                                                            <div className="d-flex align-items-center gap-1">
                                                                <Link
                                                                    to={`/books/details/${item.bookId}`}
                                                                    className="btn btn-outline-primary btn-sm px-2 bg-white"
                                                                    style={{ borderRadius: "8px" }}
                                                                >
                                                                    Details
                                                                </Link>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleReturn(item.bookId)}
                                                                    disabled={returningId === item.bookId}
                                                                    className="btn btn-primary btn-sm"
                                                                    style={{ borderRadius: "8px" }}
                                                                >
                                                                    {returningId === item.bookId ? "..." : "Return"}
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                                {filteredBooks.length === 0 && (
                                                    <tr>
                                                        <td colSpan="7" className="text-center text-muted py-4">
                                                            No currently borrowed books found.
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}

                        {!isLoading && totalPages > 1 && (
                            <div className="d-flex justify-content-center mt-4 mb-2">
                                <nav aria-label="Borrowed books pagination">
                                    <ul className="pagination shadow-sm mb-0">
                                        <li className={`page-item ${safePage === 1 ? "disabled" : ""}`}>
                                            <button
                                                type="button"
                                                className="page-link bg-white text-dark border-0 shadow-sm"
                                                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                                            >
                                                Previous
                                            </button>
                                        </li>
                                        <li className="page-item disabled">
                                            <span className="page-link text-dark bg-white fw-semibold px-3 px-sm-4 border-0 shadow-sm">
                                                Page {safePage} of {totalPages}
                                            </span>
                                        </li>
                                        <li className={`page-item ${safePage === totalPages ? "disabled" : ""}`}>
                                            <button
                                                type="button"
                                                className="page-link bg-white text-dark border-0 shadow-sm"
                                                onClick={() =>
                                                    setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                                                }
                                            >
                                                Next
                                            </button>
                                        </li>
                                    </ul>
                                </nav>
                            </div>
                        )}

                        {/* Recently Read Section (Bottom of My Books) */}
                        {!isLoading && (
                            <section aria-labelledby="recently-read-heading" className="mt-5 pt-4 border-top border-light border-opacity-25">
                                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                                    <div>
                                        <h2 id="recently-read-heading" className="h5 fw-bold text-white mb-1">
                                            Recently Read{" "}
                                            <span className="text-white-50 fw-normal">
                                                ({recentlyRead.length})
                                            </span>
                                        </h2>
                                        <p className="text-white-50 small mb-0">
                                            Books you have already read—click Read Again to borrow any of them once more.
                                        </p>
                                    </div>

                                    {recentlyRead.length > 6 && (
                                        <button
                                            type="button"
                                            className="btn btn-outline-light btn-sm"
                                            onClick={() => setShowAllRecent((prev) => !prev)}
                                        >
                                            {showAllRecent ? "Show Less" : `Show All (${recentlyRead.length})`}
                                        </button>
                                    )}
                                </div>

                                {recentlyRead.length === 0 ? (
                                    <div className="card border-0 shadow-sm glass-panel text-center py-4 px-3" style={{ borderRadius: "16px" }}>
                                        <p className="mb-0 text-dark opacity-75 small">
                                            Books you return will appear here as Already Read so you can easily read them again.
                                        </p>
                                    </div>
                                ) : viewMode === "grid" ? (
                                    <div className="row g-3 g-md-4">
                                        {visibleRecentlyRead.map((item) => {
                                            const isCurrentlyBorrowed = activeBookIds.has(item.bookId);
                                            const disableReadAgain =
                                                isCurrentlyBorrowed ||
                                                item.isOutOfStock ||
                                                borrowingId === item.bookId ||
                                                myBooks.length >= 5;

                                            let readAgainLabel = "Read Again";
                                            if (borrowingId === item.bookId) readAgainLabel = "Borrowing...";
                                            else if (isCurrentlyBorrowed) readAgainLabel = "Currently Borrowed";
                                            else if (item.isOutOfStock) readAgainLabel = "Unavailable";

                                            return (
                                                <div className="col-12 col-md-6 col-xl-4 d-flex" key={`recent-${item.bookId || item.logId}`}>
                                                    <div
                                                        className="card h-100 w-100 border-0 shadow-sm p-3 glass-panel d-flex flex-column justify-content-between text-start"
                                                        style={{ borderRadius: "16px", cursor: "pointer" }}
                                                        onClick={() => navigate(`/books/details/${item.bookId}`)}
                                                    >
                                                        <div>
                                                            <div className="d-flex justify-content-between align-items-start mb-2 gap-2">
                                                                <span
                                                                    className={`badge ${item.type === "eBook"
                                                                            ? "bg-info"
                                                                            : item.type === "Journal"
                                                                                ? "bg-danger"
                                                                                : "bg-primary"
                                                                        }`}
                                                                >
                                                                    {item.type}
                                                                </span>
                                                                <span className="badge bg-secondary">
                                                                    &#10003; Already Read
                                                                </span>
                                                            </div>

                                                            <h3
                                                                className="h5 fw-bold text-dark mt-2 mb-1 text-truncate"
                                                                title={item.title}
                                                            >
                                                                {item.title}
                                                            </h3>
                                                            <p className="opacity-75 small mb-3 text-truncate">
                                                                by {item.author}
                                                            </p>

                                                            <div className="small text-dark opacity-75 mb-3">
                                                                <div>Returned on: {formatDate(item.returnDate)}</div>
                                                                {item.timesRead > 1 && (
                                                                    <div className="fw-semibold">
                                                                        Read {item.timesRead} times
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>

                                                        <div
                                                            className="d-flex justify-content-between align-items-center mt-auto pt-3 border-top flex-nowrap gap-2"
                                                            style={{ borderColor: "rgba(30, 41, 59, 0.15)" }}
                                                        >
                                                            <Link
                                                                to={`/books/details/${item.bookId}`}
                                                                className="btn btn-outline-primary btn-sm px-2 bg-white text-nowrap"
                                                                style={{ borderRadius: "8px" }}
                                                                onClick={(e) => e.stopPropagation()}
                                                            >
                                                                Details
                                                            </Link>

                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleReadAgain(item.bookId);
                                                                }}
                                                                disabled={disableReadAgain}
                                                                className={`btn btn-sm px-3 text-nowrap ${isCurrentlyBorrowed || item.isOutOfStock
                                                                        ? "btn-outline-secondary"
                                                                        : "btn-success"
                                                                    }`}
                                                                style={{ borderRadius: "8px" }}
                                                            >
                                                                {readAgainLabel}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="card border-0 shadow glass-panel text-start" style={{ borderRadius: "16px" }}>
                                        <div className="card-body p-3 p-md-4">
                                            <div className="table-responsive">
                                                <table className="table table-hover align-middle mb-0">
                                                    <thead>
                                                        <tr className="small fw-bold text-nowrap">
                                                            <th scope="col" style={{ minWidth: "180px" }}>TITLE</th>
                                                            <th scope="col" style={{ minWidth: "140px" }}>AUTHOR</th>
                                                            <th scope="col">TYPE</th>
                                                            <th scope="col" style={{ minWidth: "120px" }}>LAST RETURNED</th>
                                                            <th scope="col">STATUS</th>
                                                            <th scope="col" style={{ minWidth: "170px" }}>ACTIONS</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {visibleRecentlyRead.map((item) => {
                                                            const isCurrentlyBorrowed = activeBookIds.has(item.bookId);
                                                            const disableReadAgain =
                                                                isCurrentlyBorrowed ||
                                                                item.isOutOfStock ||
                                                                borrowingId === item.bookId ||
                                                                myBooks.length >= 5;

                                                            let readAgainLabel = "Read Again";
                                                            if (borrowingId === item.bookId) readAgainLabel = "Borrowing...";
                                                            else if (isCurrentlyBorrowed) readAgainLabel = "Currently Borrowed";
                                                            else if (item.isOutOfStock) readAgainLabel = "Unavailable";

                                                            return (
                                                                <tr key={`recent-row-${item.bookId || item.logId}`}>
                                                                    <td className="fw-bold text-dark">
                                                                        {item.title}
                                                                        {item.timesRead > 1 && (
                                                                            <span className="badge bg-light text-dark border ms-2 fw-normal">
                                                                                {item.timesRead}x
                                                                            </span>
                                                                        )}
                                                                    </td>
                                                                    <td>{item.author}</td>
                                                                    <td className="text-nowrap">
                                                                        <span className="badge bg-light text-dark border">
                                                                            {item.type}
                                                                        </span>
                                                                    </td>
                                                                    <td className="text-nowrap">
                                                                        {formatDate(item.returnDate)}
                                                                    </td>
                                                                    <td className="text-nowrap">
                                                                        <span className="badge bg-secondary">
                                                                            &#10003; Already Read
                                                                        </span>
                                                                    </td>
                                                                    <td className="text-nowrap">
                                                                        <div className="d-flex align-items-center gap-1">
                                                                            <Link
                                                                                to={`/books/details/${item.bookId}`}
                                                                                className="btn btn-outline-primary btn-sm px-2 bg-white"
                                                                                style={{ borderRadius: "8px" }}
                                                                            >
                                                                                Details
                                                                            </Link>
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleReadAgain(item.bookId)}
                                                                                disabled={disableReadAgain}
                                                                                className={`btn btn-sm ${isCurrentlyBorrowed || item.isOutOfStock
                                                                                        ? "btn-outline-secondary"
                                                                                        : "btn-success"
                                                                                    }`}
                                                                                style={{ borderRadius: "8px" }}
                                                                            >
                                                                                {readAgainLabel}
                                                                            </button>
                                                                        </div>
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </section>
                        )}
                    </div>
                </div>
            </main>
        </div>
    );
}

export default MyBooks;
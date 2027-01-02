import React, { useEffect, useState, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import Navbar from "../Navbar";
import LoadingSpinner from "../components/LoadingSpinner";
import { useFocusTrap } from "../hooks/useFocusTrap";
import "bootstrap/dist/css/bootstrap.min.css";

function Books() {
    const navigate = useNavigate();
    const [books, setBooks] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [borrowMessage, setBorrowMessage] = useState("");
    const [borrowingId, setBorrowingId] = useState(null);
    const [viewMode, setViewMode] = useState("grid");
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

    const [borrowersModal, setBorrowersModal] = useState({
        show: false,
        bookTitle: "",
        loading: false,
        list: [],
        error: ""
    });

    const borrowersModalRef = useRef(null);

    const closeBorrowersModal = useCallback(() => {
        setBorrowersModal(prev => ({ ...prev, show: false }));
    }, []);

    useFocusTrap(borrowersModal.show, closeBorrowersModal, borrowersModalRef);

    const [filters, setFilters] = useState({
        status: "All",
        author: "",
        copies: "All",
        search: "",
        az: "None",
        type: "All"
    });

    const [currentPage, setCurrentPage] = useState(1);
    const pageSize = 9;

    const roleString = (localStorage.getItem("role") || sessionStorage.getItem("role"))?.toUpperCase() || "";
    const usernameString = (localStorage.getItem("username") || sessionStorage.getItem("username"))?.toUpperCase() || "";
    const isPrivilegedUser = roleString.includes("LIBRARIAN") || roleString.includes("ADMIN") || usernameString === "HMIR";

    const fetchBooks = useCallback(() => {
        setIsLoading(true);
        const token = (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim();
        if (!token) {
            navigate("/login");
            return;
        }

        axios.get(`${process.env.REACT_APP_API_URL}/api/Book/GetAllBooks`, {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(res => {
                const rawData = Array.isArray(res.data) ? res.data : (res.data?.$values || res.data?.books || res.data?.data || []);
                setBooks(rawData);
            })
            .catch(err => console.error("Error fetching books:", err))
            .finally(() => setIsLoading(false));
    }, [navigate]);

    useEffect(() => {
        fetchBooks();
    }, [fetchBooks]);

    useEffect(() => {
        setCurrentPage(1);
    }, [filters]);

    const handleOpenDetails = (book) => {
        const bookId = book.id || book.Id;
        navigate(`/books/details/${bookId}`);
    };

    const handleCardClick = (e, book) => {
        if (e.target.closest("button, a")) return;

        const selectedText = window.getSelection()?.toString().trim();
        if (selectedText) return;

        handleOpenDetails(book);
    };

    const handleCardKeyDown = (e, book) => {
        if (e.target !== e.currentTarget) return;

        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleOpenDetails(book);
        }
    };

    const handleViewBorrowers = async (book) => {
        const bookId = book.id || book.Id;
        const title = book.title || book.Title;
        const token = (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim();

        setBorrowersModal({ show: true, bookTitle: title, loading: true, list: [], error: "" });

        try {
            const res = await axios.get(
                `${process.env.REACT_APP_API_URL}/api/BorrowingLog/ActiveBorrowers/${bookId}`,
                { headers: { Authorization: `Bearer ${token}` } }
            );
            const raw = Array.isArray(res.data) ? res.data : (res.data?.$values || []);
            setBorrowersModal({ show: true, bookTitle: title, loading: false, list: raw, error: "" });
        } catch (err) {
            console.error("Error fetching active borrowers:", err);
            const status = err.response?.status;
            const errMsg = status === 403
                ? "Access denied (403). Your account role is not authorized for this endpoint."
                : status === 404
                    ? "Endpoint not found (404). Make sure the backend is republished."
                    : "Failed to load active borrowers.";
            setBorrowersModal({ show: true, bookTitle: title, loading: false, list: [], error: errMsg });
        }
    };

    const handleBorrow = async (bookId) => {
        setBorrowingId(bookId);
        setBorrowMessage("");

        const token = (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim();
        const storedUsername = (localStorage.getItem("username") || sessionStorage.getItem("username"))?.trim();

        if (!token || !storedUsername) {
            setBorrowMessage("Session missing. Please log in again.");
            setBorrowingId(null);
            return;
        }

        try {
            const response = await axios.post(
                `${process.env.REACT_APP_API_URL}/api/Borrow/BorrowBook`,
                { bookId: bookId, username: storedUsername },
                { headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" } }
            );

            setBorrowMessage(response.data.message || "Book borrowed successfully!");
            fetchBooks();
        } catch (err) {
            setBorrowMessage(err.response?.data?.message || "Failed to borrow book.");
        } finally {
            setBorrowingId(null);
        }
    };

    let filteredBooks = books.filter(book => {
        const copies = book.copies ?? book.copiesAvailable ?? book.Copies ?? book.CopiesAvailable ?? 0;
        const copyCount = Number(copies);
        const isAvailable = copyCount > 0;
        const bookType = book.type || book.Type || "Physical Book";
        const bAuthor = String(book.author || book.Author || "");
        const bTitle = String(book.title || book.Title || "");

        if (filters.status === "Available" && !isAvailable) return false;
        if (filters.status === "Borrowed" && isAvailable) return false;
        if (filters.type !== "All" && bookType !== filters.type) return false;

        if (filters.author && !bAuthor.toLowerCase().includes(filters.author.toLowerCase())) return false;

        if (filters.search) {
            const searchLower = filters.search.toLowerCase();
            const titleMatch = bTitle.toLowerCase().includes(searchLower);
            const authorMatch = bAuthor.toLowerCase().includes(searchLower);
            if (!titleMatch && !authorMatch) return false;
        }

        return true;
    });

    if (filters.az === "Title (A–Z)") {
        filteredBooks.sort((a, b) => (a.title || a.Title || "").localeCompare(b.title || b.Title || ""));
    } else if (filters.az === "Title (Z–A)") {
        filteredBooks.sort((a, b) => (b.title || b.Title || "").localeCompare(a.title || a.Title || ""));
    } else if (filters.az === "Author (A–Z)") {
        filteredBooks.sort((a, b) => (a.author || a.Author || "").localeCompare(b.author || b.Author || ""));
    } else if (filters.az === "Author (Z–A)") {
        filteredBooks.sort((a, b) => (b.author || b.Author || "").localeCompare(a.author || a.Author || ""));
    }

    const totalPages = Math.ceil(filteredBooks.length / pageSize);
    const paginatedBooks = filteredBooks.slice((currentPage - 1) * pageSize, currentPage * pageSize);

    return (
        <div className="p-0 min-vh-100">
            <Navbar activePage="books" />

            <main id="main-content" className="container-fluid py-3 py-md-4 px-3 px-md-4">
                <div className="row g-3 g-md-4 align-items-start">
                    <div className="col-12 col-md-3 col-lg-2">
                        <aside
                            aria-label="Book filters"
                            className="p-3 p-md-4 glass-panel filter-sidebar border-0 shadow text-start"
                        >
                            <div className="d-flex align-items-center justify-content-between mb-md-3">
                                <h2 className="h6 fw-bold mb-0">Book Filters</h2>
                                <button
                                    type="button"
                                    className="btn btn-outline-primary btn-sm d-md-none"
                                    aria-expanded={mobileFiltersOpen}
                                    aria-controls="books-filter-fields"
                                    onClick={() => setMobileFiltersOpen(prev => !prev)}
                                >
                                    {mobileFiltersOpen ? "Hide" : "Show"}
                                </button>
                            </div>

                            <div
                                id="books-filter-fields"
                                className={`${mobileFiltersOpen ? "d-block mt-3" : "d-none"} d-md-block`}
                            >
                                <div className="mb-3">
                                    <label htmlFor="filter-status" className="form-label small fw-bold">
                                        STATUS
                                    </label>
                                    <select
                                        id="filter-status"
                                        className="form-select"
                                        value={filters.status}
                                        onChange={e => setFilters({ ...filters, status: e.target.value })}
                                    >
                                        <option value="All">All</option>
                                        <option value="Available">Available</option>
                                        <option value="Borrowed">Borrowed</option>
                                    </select>
                                </div>
                                <div className="mb-3">
                                    <label htmlFor="filter-type" className="form-label small fw-bold">
                                        TYPE
                                    </label>
                                    <select
                                        id="filter-type"
                                        className="form-select"
                                        value={filters.type}
                                        onChange={e => setFilters({ ...filters, type: e.target.value })}
                                    >
                                        <option value="All">All</option>
                                        <option value="Physical Book">Physical Book</option>
                                        <option value="eBook">eBook</option>
                                        <option value="Journal">Journal</option>
                                    </select>
                                </div>
                                <div className="mb-3">
                                    <label htmlFor="filter-author" className="form-label small fw-bold">
                                        AUTHOR
                                    </label>
                                    <input
                                        id="filter-author"
                                        type="text"
                                        className="form-control"
                                        placeholder="Filter by Author"
                                        value={filters.author}
                                        onChange={e => setFilters({ ...filters, author: e.target.value })}
                                    />
                                </div>
                                <div className="mb-3">
                                    <label htmlFor="filter-sort" className="form-label small fw-bold">
                                        SORT ORDER
                                    </label>
                                    <select
                                        id="filter-sort"
                                        className="form-select"
                                        value={filters.az}
                                        onChange={e => setFilters({ ...filters, az: e.target.value })}
                                    >
                                        <option value="None">None</option>
                                        <option value="Title (A–Z)">Title (A–Z)</option>
                                        <option value="Title (Z–A)">Title (Z–A)</option>
                                        <option value="Author (A–Z)">Author (A–Z)</option>
                                        <option value="Author (Z–A)">Author (Z–A)</option>
                                    </select>
                                </div>
                                <button
                                    type="button"
                                    className="btn btn-primary w-100 mt-1"
                                    onClick={() =>
                                        setFilters({
                                            status: "All",
                                            author: "",
                                            copies: "All",
                                            search: "",
                                            az: "None",
                                            type: "All"
                                        })
                                    }
                                >
                                    Reset Filters
                                </button>
                            </div>
                        </aside>
                    </div>

                    <div className="col-12 col-md-9 col-lg-10 d-flex flex-column">
                        <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center justify-content-between mb-4 gap-3">
                            <div className="d-flex align-items-center justify-content-between gap-2 order-1">
                                <h1 className="h5 fw-bold mb-0 text-white">
                                    Books <span className="text-white-50 fw-normal">({filteredBooks.length})</span>
                                </h1>

                                <div className="d-flex align-items-center gap-2 d-lg-none">
                                    {isPrivilegedUser && (
                                        <Link to="/add-book" className="btn btn-success btn-sm fw-semibold text-nowrap">
                                            + Add Book
                                        </Link>
                                    )}

                                    <div className="btn-group btn-group-sm" role="group" aria-label="Book layout view">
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

                            <div className="flex-grow-1 order-2" style={{ maxWidth: "460px" }}>
                                <label htmlFor="books-search-input" className="visually-hidden">
                                    Search books by title or author
                                </label>
                                <input
                                    id="books-search-input"
                                    type="search"
                                    className="form-control bg-white text-dark border-0"
                                    placeholder="Search title or author..."
                                    value={filters.search}
                                    onChange={e => setFilters({ ...filters, search: e.target.value })}
                                />
                            </div>

                            <div className="d-none d-lg-flex align-items-center gap-2 order-3">
                                {isPrivilegedUser && (
                                    <Link to="/add-book" className="btn btn-success fw-semibold text-nowrap">
                                        Add Book
                                    </Link>
                                )}

                                <div className="btn-group" role="group" aria-label="Book layout view">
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

                        {borrowMessage && (
                            <div
                                className={`alert ${borrowMessage.includes("successfully") ? "alert-success" : "alert-danger"} alert-dismissible fade show text-start`}
                                role="alert"
                            >
                                {borrowMessage}
                                <button
                                    type="button"
                                    className="btn-close"
                                    aria-label="Dismiss notification"
                                    onClick={() => setBorrowMessage("")}
                                ></button>
                            </div>
                        )}

                        {isLoading ? (
                            viewMode === "grid" ? (
                                <div className="row g-3 g-md-4">
                                    {Array.from({ length: 6 }).map((_, index) => (
                                        <div className="col-12 col-md-6 col-xl-4 d-flex" key={index}>
                                            <div
                                                className="card h-100 w-100 border-0 shadow-sm p-3 position-relative glass-panel d-flex flex-column justify-content-between text-start"
                                                style={{ borderRadius: "16px", minHeight: "220px" }}
                                            >
                                                <div className="placeholder-glow">
                                                    <div className="d-flex justify-content-between align-items-center mb-2">
                                                        <span className="placeholder col-4 rounded" style={{ height: "24px" }}></span>
                                                        <span className="placeholder col-3 rounded" style={{ height: "24px" }}></span>
                                                    </div>

                                                    <h5 className="mt-3 mb-2">
                                                        <span className="placeholder col-10 rounded"></span>
                                                    </h5>
                                                    <p className="mb-3">
                                                        <span className="placeholder col-6 rounded"></span>
                                                    </p>
                                                </div>

                                                <div
                                                    className="d-flex justify-content-between align-items-center mt-auto pt-3 border-top gap-2 placeholder-glow"
                                                    style={{ borderColor: "rgba(30, 41, 59, 0.15)" }}
                                                >
                                                    <span className="placeholder col-3 rounded" style={{ height: "20px" }}></span>
                                                    <div className="d-flex align-items-center gap-1">
                                                        <span className="placeholder rounded" style={{ width: "65px", height: "31px" }}></span>
                                                        <span className="placeholder rounded" style={{ width: "65px", height: "31px" }}></span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="card border-0 shadow glass-panel" style={{ borderRadius: "16px" }}>
                                    <div className="card-body p-5 d-flex justify-content-center">
                                        <LoadingSpinner />
                                    </div>
                                </div>
                            )
                        ) : viewMode === "grid" ? (
                            <div className="row g-3 g-md-4">
                                {paginatedBooks.map(book => {
                                    const bookId = book.id || book.Id;
                                    const title = book.title || book.Title;
                                    const author = book.author || book.Author;
                                    const copies = book.copies ?? book.copiesAvailable ?? book.Copies ?? book.CopiesAvailable ?? 0;
                                    const copyCount = Number(copies);
                                    const isBookAvailable = copyCount > 0;
                                    const bookType = book.type || book.Type || "Physical Book";

                                    return (
                                        <div className="col-12 col-md-6 col-xl-4 d-flex" key={bookId}>
                                            <div
                                                role="button"
                                                tabIndex={0}
                                                aria-label={`View details for ${title} by ${author}`}
                                                className="card h-100 w-100 border-0 shadow-sm p-3 position-relative glass-panel d-flex flex-column justify-content-between text-start"
                                                style={{ borderRadius: "16px", cursor: "pointer", userSelect: "text" }}
                                                onClick={(e) => handleCardClick(e, book)}
                                                onKeyDown={(e) => handleCardKeyDown(e, book)}
                                            >
                                                <div>
                                                    <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
                                                        <span className={`badge ${bookType === "eBook" ? "bg-info" : bookType === "Journal" ? "bg-danger" : "bg-primary"}`}>
                                                            {bookType}
                                                        </span>
                                                        <span className={`badge ${isBookAvailable ? "bg-success" : "bg-secondary"}`}>
                                                            {isBookAvailable ? "Available" : "Borrowed"}
                                                        </span>
                                                    </div>
                                                    <h2
                                                        className="h5 fw-bold text-dark mt-2 mb-1 text-truncate"
                                                        style={{ userSelect: "text" }}
                                                        title={title}
                                                    >
                                                        {title}
                                                    </h2>
                                                    <p
                                                        className="opacity-75 small mb-2 text-truncate"
                                                        style={{ userSelect: "text" }}
                                                    >
                                                        by {author}
                                                    </p>
                                                    <p className="fw-semibold small opacity-75 mb-3">
                                                        {copyCount} {copyCount === 1 ? "copy" : "copies"} left
                                                    </p>
                                                </div>

                                                <div
                                                    className="d-flex align-items-center justify-content-between mt-auto pt-3 border-top gap-2"
                                                    style={{ borderColor: "rgba(30, 41, 59, 0.15)" }}
                                                >
                                                    <div className="d-flex align-items-center gap-1">
                                                        <Link
                                                            to={`/books/details/${bookId}`}
                                                            className="btn btn-outline-primary btn-sm px-2 bg-white text-nowrap"
                                                            style={{ borderRadius: "8px" }}
                                                            onClick={e => e.stopPropagation()}
                                                        >
                                                            Details
                                                        </Link>

                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleBorrow(bookId);
                                                            }}
                                                            disabled={borrowingId === bookId || !isBookAvailable}
                                                            className="btn btn-primary btn-sm px-2 text-nowrap"
                                                            style={{ borderRadius: "8px" }}
                                                        >
                                                            {borrowingId === bookId ? "..." : "Borrow"}
                                                        </button>
                                                    </div>

                                                    {isPrivilegedUser && (
                                                        <div className="d-flex align-items-center gap-1 flex-nowrap">
                                                            <button
                                                                type="button"
                                                                className="btn btn-info btn-sm text-white"
                                                                title={`View active borrowers for ${title}`}
                                                                aria-label={`View active borrowers for ${title}`}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleViewBorrowers(book);
                                                                }}
                                                            >
                                                                <span aria-hidden="true">👥</span>
                                                            </button>
                                                            <Link
                                                                to={`/books/update/${bookId}`}
                                                                className="btn btn-warning btn-sm"
                                                                title={`Edit ${title}`}
                                                                aria-label={`Edit ${title}`}
                                                                onClick={e => e.stopPropagation()}
                                                            >
                                                                <span aria-hidden="true">✎</span>
                                                            </Link>
                                                            <Link
                                                                to={`/books/delete/${bookId}`}
                                                                className="btn btn-danger btn-sm"
                                                                title={`Delete ${title}`}
                                                                aria-label={`Delete ${title}`}
                                                                onClick={e => e.stopPropagation()}
                                                            >
                                                                <span aria-hidden="true">🗑</span>
                                                            </Link>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                                {filteredBooks.length === 0 && <div className="col-12 text-center text-white py-5">No books found.</div>}
                            </div>
                        ) : (
                            <div className="card border-0 shadow glass-panel text-start" style={{ borderRadius: "16px" }}>
                                <div className="card-body p-0 p-sm-2 p-md-2">
                                    <div className="mobile-status-legend d-flex d-md-none flex-wrap gap-3 mb-2">
                                        <span className="legend-item">
                                            <span className="legend-swatch swatch-available" aria-hidden="true"></span>
                                            Available
                                        </span>
                                        <span className="legend-item">
                                            <span className="legend-swatch swatch-out-of-stock" aria-hidden="true"></span>
                                            Out of Stock
                                        </span>
                                    </div>

                                    <div className="table-responsive">
                                        <table className="table table-hover align-middle text-start mb-0 books-compact-table">
                                            <thead>
                                                <tr className="small fw-bold text-nowrap">
                                                    <th scope="col" className="col-id d-none d-md-table-cell">ID</th>
                                                    <th scope="col" className="col-book-main">TITLE</th>
                                                    <th scope="col" className="col-author d-none d-md-table-cell">AUTHOR</th>
                                                    <th scope="col" className="col-type d-none d-md-table-cell">TYPE</th>
                                                    <th scope="col" className="col-copies text-center text-md-start">
                                                        <span className="d-none d-md-inline">COPIES</span>
                                                        <span className="d-md-none">QTY</span>
                                                    </th>
                                                    <th scope="col" className="col-status d-none d-md-table-cell">STATUS</th>
                                                    <th scope="col" className="col-book-actions text-end text-md-start">ACTIONS</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {paginatedBooks.map(book => {
                                                    const bookId = book.id || book.Id;
                                                    const title = book.title || book.Title;
                                                    const author = book.author || book.Author;
                                                    const copies = book.copies ?? book.copiesAvailable ?? book.Copies ?? book.CopiesAvailable ?? 0;
                                                    const copyCount = Number(copies);
                                                    const isBookAvailable = copyCount > 0;
                                                    const bookType = book.type || book.Type || "Physical Book";

                                                    return (
                                                        <tr
                                                            key={bookId}
                                                            className={isBookAvailable ? "status-row-available" : "status-row-out-of-stock"}
                                                        >
                                                            <td className="col-id fw-semibold text-nowrap d-none d-md-table-cell">{bookId}</td>
                                                            <td className="col-book-main book-title-cell">
                                                                <div className="fw-bold text-dark">{title}</div>
                                                                <div className="mobile-sub-meta d-md-none text-muted mt-1">
                                                                    {author} · {bookType}
                                                                </div>
                                                            </td>
                                                            <td className="col-author d-none d-md-table-cell">{author}</td>
                                                            <td className="col-type text-nowrap d-none d-md-table-cell">
                                                                <span className="badge bg-light text-dark border">{bookType}</span>
                                                            </td>
                                                            <td className="col-copies text-nowrap text-center text-md-start">{copyCount}</td>
                                                            <td className="col-status text-nowrap d-none d-md-table-cell">
                                                                <span className={`badge ${isBookAvailable ? "bg-success" : "bg-secondary"}`}>
                                                                    {isBookAvailable ? "Available" : "Out of Stock"}
                                                                </span>
                                                            </td>
                                                            <td className="col-book-actions">
                                                                <div className="d-flex align-items-center justify-content-end justify-content-md-start gap-1 flex-wrap flex-lg-nowrap">
                                                                    <Link
                                                                        to={`/books/details/${bookId}`}
                                                                        className="btn btn-outline-primary btn-sm bg-white book-action-btn"
                                                                        title={`Details for ${title}`}
                                                                        aria-label={`Details for ${title}`}
                                                                        style={{ borderRadius: "8px" }}
                                                                    >
                                                                        <span className="d-none d-md-inline">Details</span>
                                                                        <span className="d-md-none" aria-hidden="true">👁</span>
                                                                    </Link>

                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleBorrow(bookId)}
                                                                        disabled={borrowingId === bookId || !isBookAvailable}
                                                                        className="btn btn-primary btn-sm book-action-btn"
                                                                        title={`Borrow ${title}`}
                                                                        aria-label={`Borrow ${title}`}
                                                                    >
                                                                        <span className="d-none d-md-inline">Borrow</span>
                                                                        <span className="d-md-none" aria-hidden="true">📖</span>
                                                                    </button>

                                                                    {isPrivilegedUser && (
                                                                        <>
                                                                            <button
                                                                                type="button"
                                                                                className="btn btn-info btn-sm text-white book-action-btn"
                                                                                title={`View active borrowers for ${title}`}
                                                                                aria-label={`View active borrowers for ${title}`}
                                                                                onClick={() => handleViewBorrowers(book)}
                                                                            >
                                                                                <span className="d-none d-md-inline">Borrowers</span>
                                                                                <span className="d-md-none" aria-hidden="true">👥</span>
                                                                            </button>
                                                                            <Link
                                                                                to={`/books/update/${bookId}`}
                                                                                className="btn btn-warning btn-sm book-action-btn"
                                                                                title={`Edit ${title}`}
                                                                                aria-label={`Edit ${title}`}
                                                                            >
                                                                                <span className="d-none d-md-inline">Update</span>
                                                                                <span className="d-md-none" aria-hidden="true">✎</span>
                                                                            </Link>
                                                                            <Link
                                                                                to={`/books/delete/${bookId}`}
                                                                                className="btn btn-danger btn-sm book-action-btn"
                                                                                title={`Delete ${title}`}
                                                                                aria-label={`Delete ${title}`}
                                                                            >
                                                                                <span className="d-none d-md-inline">Delete</span>
                                                                                <span className="d-md-none" aria-hidden="true">🗑</span>
                                                                            </Link>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                                {filteredBooks.length === 0 && (
                                                    <tr><td colSpan="7" className="text-center text-muted py-4">No records match filters</td></tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}

                        {!isLoading && totalPages > 1 && (
                            <div className="d-flex justify-content-center mt-4 mb-2">
                                <nav aria-label="Books pagination">
                                    <ul className="pagination shadow-sm mb-0">
                                        <li className={`page-item ${currentPage === 1 ? "disabled" : ""}`}>
                                            <button
                                                type="button"
                                                className="page-link bg-white text-dark border-0 shadow-sm"
                                                aria-label="Previous page"
                                                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                            >
                                                Previous
                                            </button>
                                        </li>
                                        <li className="page-item disabled">
                                            <span className="page-link text-dark bg-white fw-semibold px-3 px-sm-4 border-0 shadow-sm">
                                                Page {currentPage} of {totalPages}
                                            </span>
                                        </li>
                                        <li className={`page-item ${currentPage === totalPages ? "disabled" : ""}`}>
                                            <button
                                                type="button"
                                                className="page-link bg-white text-dark border-0 shadow-sm"
                                                aria-label="Next page"
                                                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                            >
                                                Next
                                            </button>
                                        </li>
                                    </ul>
                                </nav>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            {borrowersModal.show && (
                <div
                    className="modal fade show d-block"
                    style={{ backgroundColor: "rgba(0,0,0,0.5)" }}
                    onClick={closeBorrowersModal}
                >
                    <div
                        className="modal-dialog modal-dialog-centered modal-dialog-scrollable"
                        onClick={e => e.stopPropagation()}
                    >
                        <div
                            ref={borrowersModalRef}
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="borrowers-modal-title"
                            tabIndex={-1}
                            className="modal-content border-0 shadow rounded-4 text-start"
                        >
                            <div className="modal-header">
                                <h2 id="borrowers-modal-title" className="modal-title h5 fw-bold">
                                    Active Borrowers — {borrowersModal.bookTitle}
                                </h2>
                                <button
                                    type="button"
                                    className="btn-close"
                                    aria-label="Close borrowers modal"
                                    onClick={closeBorrowersModal}
                                ></button>
                            </div>
                            <div className="modal-body">
                                {borrowersModal.loading ? (
                                    <p role="status" className="text-muted mb-0">
                                        Loading borrowers...
                                    </p>
                                ) : borrowersModal.error ? (
                                    <div role="alert" className="alert alert-danger mb-0">
                                        {borrowersModal.error}
                                    </div>
                                ) : borrowersModal.list.length === 0 ? (
                                    <p className="text-muted mb-0">
                                        No active borrowers for this book.
                                    </p>
                                ) : (
                                    <div className="table-responsive">
                                        <table className="table table-sm align-middle mb-0">
                                            <thead>
                                                <tr className="small text-muted text-nowrap">
                                                    <th scope="col">Username</th>
                                                    <th scope="col">Borrowed</th>
                                                    <th scope="col">Due Date</th>
                                                    <th scope="col">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {borrowersModal.list.map(b => (
                                                    <tr key={b.borrowingLogId || b.BorrowingLogId}>
                                                        <td className="fw-semibold">
                                                            {b.username || b.Username}
                                                        </td>
                                                        <td className="text-nowrap">
                                                            {new Date(b.borrowDate || b.BorrowDate).toLocaleDateString()}
                                                        </td>
                                                        <td className="text-nowrap">
                                                            {new Date(b.dueDate || b.DueDate).toLocaleDateString()}
                                                        </td>
                                                        <td className="text-nowrap">
                                                            {(b.isOverdue || b.IsOverdue) ? (
                                                                <span className="badge bg-danger">Overdue</span>
                                                            ) : (
                                                                <span className="badge bg-primary">Active</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                            <div className="modal-footer">
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={closeBorrowersModal}
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default Books;

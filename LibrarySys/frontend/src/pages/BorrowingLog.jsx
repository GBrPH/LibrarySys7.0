import React, { useEffect, useState, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import Navbar from "../Navbar";
import LoadingSpinner from "../components/LoadingSpinner";
import "bootstrap/dist/css/bootstrap.min.css";

const VALID_STATUSES = ["All", "Active", "Returned", "Overdue"];

function BorrowingLog() {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const paramStatus = searchParams.get("status");
    const initialStatus = VALID_STATUSES.includes(paramStatus) ? paramStatus : "All";

    const [logs, setLogs] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [viewMode, setViewMode] = useState("list");
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
    const [filters, setFilters] = useState({
        status: initialStatus,
        username: "",
        bookTitle: "",
        search: ""
    });

    const [currentPage, setCurrentPage] = useState(1);
    const pageSize = 10;

    useEffect(() => {
        const statusFromUrl = searchParams.get("status");
        const nextStatus = statusFromUrl && VALID_STATUSES.includes(statusFromUrl) ? statusFromUrl : "All";
        setFilters(prev => (prev.status === nextStatus ? prev : { ...prev, status: nextStatus }));
    }, [searchParams]);

    const getLogStatusInfo = useCallback((log) => {
        const borrowDate = log.borrowDate || log.BorrowDate;
        const dueDate = log.dueDate || log.DueDate;
        const returnDate = log.returnDate || log.ReturnDate;
        const apiOverdue = Boolean(log.isOverdue ?? log.IsOverdue ?? false);

        const isReturned = Boolean(returnDate && !String(returnDate).startsWith("0001"));

        let dueDateObj = null;
        if (dueDate && !String(dueDate).startsWith("0001")) {
            dueDateObj = new Date(dueDate);
        } else if (borrowDate) {
            dueDateObj = new Date(borrowDate);
            dueDateObj.setDate(dueDateObj.getDate() + 14);
        }

        const today = new Date().setHours(0, 0, 0, 0);
        const dueTime = dueDateObj ? new Date(dueDateObj).setHours(0, 0, 0, 0) : null;
        const isCurrentlyOverdue = Boolean(!isReturned && (apiOverdue || (dueTime !== null && today > dueTime)));

        const daysUntilDue = dueTime !== null ? Math.ceil((dueTime - today) / (1000 * 60 * 60 * 24)) : null;
        const isDueSoon = Boolean(!isReturned && !isCurrentlyOverdue && daysUntilDue !== null && daysUntilDue <= 3 && daysUntilDue >= 0);

        return { dueDateObj, isReturned, isCurrentlyOverdue, isDueSoon, apiOverdue };
    }, []);

    const fetchLogs = useCallback(() => {
        setIsLoading(true);
        const token = (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim();
        if (!token) {
            navigate("/login");
            return;
        }

        const baseUrl = process.env.REACT_APP_API_URL || "";

        axios.get(`${baseUrl}/api/BorrowingLog/GetAllLog`, {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(res => {
                let rawLogs = [];
                if (Array.isArray(res.data)) {
                    rawLogs = res.data;
                } else if (res.data && typeof res.data === "object") {
                    const firstArray = Object.values(res.data).find(val => Array.isArray(val));
                    rawLogs = firstArray || [];
                }

                const sorted = [...rawLogs].sort((a, b) => {
                    const dateA = new Date(a.borrowDate || a.BorrowDate || 0);
                    const dateB = new Date(b.borrowDate || b.BorrowDate || 0);
                    return dateB - dateA;
                });
                setLogs(sorted);
            })
            .catch(err => console.error("Error fetching borrowing logs:", err))
            .finally(() => setIsLoading(false));
    }, [navigate]);

    useEffect(() => {
        fetchLogs();
    }, [fetchLogs]);

    useEffect(() => {
        setCurrentPage(1);
    }, [filters]);

    const handleStatusChange = (newStatus) => {
        setFilters(prev => ({ ...prev, status: newStatus }));
        if (newStatus === "All") {
            setSearchParams({});
        } else {
            setSearchParams({ status: newStatus });
        }
    };

    const handleResetFilters = () => {
        setFilters({ status: "All", username: "", bookTitle: "", search: "" });
        setSearchParams({});
    };

    const filteredLogs = logs.filter(log => {
        const { isReturned, isCurrentlyOverdue } = getLogStatusInfo(log);

        if (filters.status !== "All") {
            const targetStatus = filters.status.toLowerCase();
            if (targetStatus === "active" && (isReturned || isCurrentlyOverdue)) return false;
            if (targetStatus === "returned" && !isReturned) return false;
            if (targetStatus === "overdue" && !isCurrentlyOverdue) return false;
        }

        const uName = String(log.username || log.Username || "");
        const bTitle = String(log.bookTitle || log.BookTitle || "");

        if (filters.username && !uName.toLowerCase().includes(filters.username.toLowerCase())) return false;
        if (filters.bookTitle && !bTitle.toLowerCase().includes(filters.bookTitle.toLowerCase())) return false;

        if (filters.search) {
            const s = filters.search.toLowerCase();
            if (!uName.toLowerCase().includes(s) && !bTitle.toLowerCase().includes(s)) return false;
        }

        return true;
    });

    const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * pageSize;
    const paginatedLogs = filteredLogs.slice(startIndex, startIndex + pageSize);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    return (
        <div className="p-0 min-vh-100">
            <Navbar activePage="logs" />

            <main id="main-content" className="container-fluid py-3 py-md-4 px-3 px-md-4">
                <div className="row g-3 g-md-4 align-items-start">
                    {/* Collapsible Filter Sidebar on Phone (< 768px) */}
                    <div className="col-12 col-md-3 col-lg-2">
                        <aside
                            aria-label="Borrowing log filters"
                            className="p-3 p-md-4 glass-panel filter-sidebar border-0 shadow text-start"
                        >
                            <div className="d-flex align-items-center justify-content-between mb-md-3">
                                <h2 className="h6 fw-bold mb-0">Log Filters</h2>
                                <button
                                    type="button"
                                    className="btn btn-outline-primary btn-sm d-md-none"
                                    aria-expanded={mobileFiltersOpen}
                                    aria-controls="log-filter-fields"
                                    onClick={() => setMobileFiltersOpen(prev => !prev)}
                                >
                                    {mobileFiltersOpen ? "Hide" : "Show"}
                                </button>
                            </div>

                            <div
                                id="log-filter-fields"
                                className={`${mobileFiltersOpen ? "d-block mt-3" : "d-none"} d-md-block`}
                            >
                                <div className="mb-3">
                                    <label htmlFor="log-filter-status" className="form-label small fw-bold">
                                        STATUS
                                    </label>
                                    <select
                                        id="log-filter-status"
                                        className="form-select"
                                        value={filters.status}
                                        onChange={e => handleStatusChange(e.target.value)}
                                    >
                                        <option value="All">All</option>
                                        <option value="Active">Active</option>
                                        <option value="Returned">Returned</option>
                                        <option value="Overdue">Overdue</option>
                                    </select>
                                </div>

                                <div className="mb-3">
                                    <label htmlFor="log-filter-borrower" className="form-label small fw-bold">
                                        BORROWER
                                    </label>
                                    <input
                                        id="log-filter-borrower"
                                        type="text"
                                        className="form-control"
                                        placeholder="Filter by Borrower"
                                        value={filters.username}
                                        onChange={e => setFilters({ ...filters, username: e.target.value })}
                                    />
                                </div>

                                <div className="mb-3">
                                    <label htmlFor="log-filter-book" className="form-label small fw-bold">
                                        BOOK TITLE
                                    </label>
                                    <input
                                        id="log-filter-book"
                                        type="text"
                                        className="form-control"
                                        placeholder="Filter by Book Title"
                                        value={filters.bookTitle}
                                        onChange={e => setFilters({ ...filters, bookTitle: e.target.value })}
                                    />
                                </div>

                                <button
                                    type="button"
                                    className="btn btn-primary w-100 mt-1"
                                    onClick={handleResetFilters}
                                >
                                    Reset Filters
                                </button>
                            </div>
                        </aside>
                    </div>

                    <div className="col-12 col-md-9 col-lg-10 d-flex flex-column min-w-0">
                        {/* Aligned Header Bar */}
                        <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center justify-content-between mb-4 gap-3">
                            <div className="d-flex align-items-center justify-content-between gap-2 order-1">
                                <h1 className="h5 fw-bold mb-0 text-white">
                                    Borrowing Logs{" "}
                                    <span className="text-white-50 fw-normal">({filteredLogs.length})</span>
                                </h1>

                                <div className="btn-group btn-group-sm d-lg-none" role="group" aria-label="Log layout view">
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

                            <div className="flex-grow-1 order-2" style={{ maxWidth: "460px" }}>
                                <label htmlFor="log-search-input" className="visually-hidden">
                                    Search borrowing logs by borrower or book title
                                </label>
                                <input
                                    id="log-search-input"
                                    type="search"
                                    className="form-control bg-white text-dark border-0"
                                    placeholder="Search by borrower or book title..."
                                    value={filters.search}
                                    onChange={e => setFilters({ ...filters, search: e.target.value })}
                                />
                            </div>

                            <div className="d-none d-lg-flex align-items-center gap-2 order-3">
                                <div className="btn-group" role="group" aria-label="Log layout view">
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

                        <div className="d-flex flex-column">
                            {isLoading ? (
                                <div className="card border-0 shadow glass-panel">
                                    <div className="card-body p-5 d-flex justify-content-center align-items-center" style={{ minHeight: "300px" }}>
                                        <LoadingSpinner />
                                    </div>
                                </div>
                            ) : viewMode === "list" ? (
                                <div className="card border-0 shadow glass-panel text-start">
                                    <div className="card-body p-3 p-md-4">
                                        {/* Mobile-only status row color legend */}
                                        <div
                                            className="d-flex d-md-none flex-wrap align-items-center gap-2 mb-3 mobile-status-legend"
                                            aria-label="Row status color legend"
                                        >
                                            <span className="legend-item">
                                                <span className="legend-swatch swatch-active" aria-hidden="true"></span>
                                                Active
                                            </span>
                                            <span className="legend-item">
                                                <span className="legend-swatch swatch-due-soon" aria-hidden="true"></span>
                                                Due Soon
                                            </span>
                                            <span className="legend-item">
                                                <span className="legend-swatch swatch-overdue" aria-hidden="true"></span>
                                                Overdue
                                            </span>
                                            <span className="legend-item">
                                                <span className="legend-swatch swatch-returned" aria-hidden="true"></span>
                                                Returned
                                            </span>
                                            <span className="legend-item">
                                                <span className="legend-swatch swatch-returned-late" aria-hidden="true"></span>
                                                Returned Late
                                            </span>
                                        </div>

                                        <div className="table-responsive">
                                            <table className="table table-hover align-middle text-start mb-0 log-activity-table">
                                                <thead>
                                                    <tr className="small fw-bold text-nowrap">
                                                        <th scope="col" className="d-none d-md-table-cell col-id">ID</th>
                                                        <th scope="col" className="col-user text-center text-md-start">BORROWER</th>
                                                        <th scope="col" className="col-book">BOOK TITLE</th>
                                                        <th scope="col" className="d-none d-md-table-cell col-date">BORROW DATE</th>
                                                        <th scope="col" className="d-none d-md-table-cell col-date">DUE DATE</th>
                                                        <th scope="col" className="d-none d-md-table-cell col-date">RETURN DATE</th>
                                                        <th scope="col" className="d-none d-md-table-cell col-status">STATUS</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {paginatedLogs.map(log => {
                                                        const logId = log.id || log.Id;
                                                        const username = log.username || log.Username;
                                                        const bookTitle = log.bookTitle || log.BookTitle;
                                                        const borrowDate = log.borrowDate || log.BorrowDate;
                                                        const returnDate = log.returnDate || log.ReturnDate;
                                                        const {
                                                            dueDateObj,
                                                            isReturned,
                                                            isCurrentlyOverdue,
                                                            isDueSoon,
                                                            apiOverdue
                                                        } = getLogStatusInfo(log);

                                                        let statusLabel = "Active";
                                                        let rowStatusClass = "status-row-active";
                                                        if (isReturned) {
                                                            statusLabel = apiOverdue ? "Returned Late" : "Returned";
                                                            rowStatusClass = apiOverdue ? "status-row-returned-late" : "status-row-returned";
                                                        } else if (isCurrentlyOverdue) {
                                                            statusLabel = "Overdue";
                                                            rowStatusClass = "status-row-overdue";
                                                        } else if (isDueSoon) {
                                                            statusLabel = "Due Soon";
                                                            rowStatusClass = "status-row-due-soon";
                                                        }

                                                        return (
                                                            <tr key={logId} className={rowStatusClass}>
                                                                <td className="d-none d-md-table-cell fw-semibold text-nowrap">
                                                                    {logId}
                                                                </td>
                                                                <td className="col-user">
                                                                    <div className="d-flex flex-column flex-md-row align-items-center gap-1 gap-md-2">
                                                                        <div
                                                                            aria-hidden="true"
                                                                            className="bg-primary text-white fw-bold rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 activity-avatar"
                                                                        >
                                                                            {username ? username.charAt(0).toUpperCase() : "U"}
                                                                        </div>
                                                                        <div className="d-flex flex-column align-items-center align-items-md-start min-w-0">
                                                                            <span
                                                                                className="fw-bold text-dark activity-username text-center text-md-start"
                                                                                title={username}
                                                                            >
                                                                                {username}
                                                                            </span>
                                                                            <span className="d-md-none text-muted mobile-sub-meta">
                                                                                #{logId}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                </td>
                                                                <td className="col-book fw-semibold book-title-cell" title={bookTitle}>
                                                                    {bookTitle}
                                                                    <span className="d-md-none visually-hidden">
                                                                        {" "}— Status: {statusLabel}
                                                                    </span>
                                                                </td>
                                                                <td className="d-none d-md-table-cell text-nowrap">
                                                                    {borrowDate ? new Date(borrowDate).toLocaleDateString() : "-"}
                                                                </td>
                                                                <td className="d-none d-md-table-cell text-nowrap">
                                                                    <span className={`fw-semibold ${isCurrentlyOverdue ? "text-danger" : isDueSoon ? "text-warning" : ""}`}>
                                                                        {dueDateObj ? dueDateObj.toLocaleDateString() : "-"}
                                                                    </span>
                                                                </td>
                                                                <td className="d-none d-md-table-cell text-nowrap">
                                                                    {isReturned ? new Date(returnDate).toLocaleDateString() : "-"}
                                                                </td>
                                                                <td className="d-none d-md-table-cell text-nowrap">
                                                                    {isReturned ? (
                                                                        <span className={`badge ${apiOverdue ? "bg-danger" : "bg-secondary"}`}>
                                                                            {apiOverdue ? "Returned Late" : "Returned"}
                                                                        </span>
                                                                    ) : isCurrentlyOverdue ? (
                                                                        <span className="badge bg-danger shadow-sm">Overdue</span>
                                                                    ) : isDueSoon ? (
                                                                        <span className="badge bg-warning text-dark shadow-sm">Due Soon</span>
                                                                    ) : (
                                                                        <span className="badge bg-success">Active</span>
                                                                    )}
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}

                                                    {filteredLogs.length === 0 && (
                                                        <tr>
                                                            <td colSpan={7} className="text-center text-muted py-4">
                                                                No records match filters
                                                            </td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="row g-3 g-md-4">
                                    {paginatedLogs.map(log => {
                                        const logId = log.id || log.Id;
                                        const username = log.username || log.Username;
                                        const bookTitle = log.bookTitle || log.BookTitle;
                                        const borrowDate = log.borrowDate || log.BorrowDate;
                                        const returnDate = log.returnDate || log.ReturnDate;
                                        const {
                                            dueDateObj,
                                            isReturned,
                                            isCurrentlyOverdue,
                                            isDueSoon,
                                            apiOverdue
                                        } = getLogStatusInfo(log);

                                        return (
                                            <div className="col-12 col-md-6 col-xl-4 d-flex" key={logId}>
                                                <div className="card h-100 w-100 border-0 shadow-sm p-3 glass-panel d-flex flex-column justify-content-between text-start">
                                                    <div>
                                                        <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
                                                            <div className="d-flex align-items-center gap-2" style={{ minWidth: 0 }}>
                                                                <div
                                                                    aria-hidden="true"
                                                                    className="bg-primary text-white fw-bold rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                                                                    style={{ width: "38px", height: "38px", fontSize: "0.95rem" }}
                                                                >
                                                                    {username ? username.charAt(0).toUpperCase() : "U"}
                                                                </div>
                                                                <div style={{ minWidth: 0 }}>
                                                                    <div className="fw-bold text-truncate" title={username}>
                                                                        {username}
                                                                    </div>
                                                                    <small className="opacity-75">ID: {logId}</small>
                                                                </div>
                                                            </div>
                                                            <span className="flex-shrink-0">
                                                                {isReturned ? (
                                                                    <span className={`badge ${apiOverdue ? "bg-danger" : "bg-secondary"}`}>
                                                                        {apiOverdue ? "Returned Late" : "Returned"}
                                                                    </span>
                                                                ) : isCurrentlyOverdue ? (
                                                                    <span className="badge bg-danger">Overdue</span>
                                                                ) : isDueSoon ? (
                                                                    <span className="badge bg-warning text-dark">Due Soon</span>
                                                                ) : (
                                                                    <span className="badge bg-success">Active</span>
                                                                )}
                                                            </span>
                                                        </div>
                                                        <h2 className="h6 fw-bold mb-3 mt-1 text-truncate" title={bookTitle}>
                                                            {bookTitle}
                                                        </h2>
                                                    </div>
                                                    <div className="d-flex flex-column gap-2 mt-auto pt-3 border-top" style={{ borderColor: "rgba(30, 41, 59, 0.15)" }}>
                                                        <div className="d-flex justify-content-between small gap-2">
                                                            <span className="fw-bold opacity-75">Borrowed:</span>
                                                            <span className="fw-semibold text-nowrap">
                                                                {borrowDate ? new Date(borrowDate).toLocaleDateString() : "-"}
                                                            </span>
                                                        </div>
                                                        <div className="d-flex justify-content-between small gap-2">
                                                            <span className="fw-bold opacity-75">Due Date:</span>
                                                            <span className={`fw-semibold text-nowrap ${isCurrentlyOverdue ? "text-danger" : ""}`}>
                                                                {dueDateObj ? dueDateObj.toLocaleDateString() : "-"}
                                                            </span>
                                                        </div>
                                                        {isReturned && (
                                                            <div className="d-flex justify-content-between small gap-2">
                                                                <span className="fw-bold opacity-75">Returned:</span>
                                                                <span className="fw-semibold text-nowrap">
                                                                    {new Date(returnDate).toLocaleDateString()}
                                                                </span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {filteredLogs.length === 0 && (
                                        <div className="col-12 text-center text-white py-5">No logs found.</div>
                                    )}
                                </div>
                            )}
                        </div>

                        {!isLoading && totalPages > 1 && (
                            <div className="d-flex justify-content-center mt-4 mb-2">
                                <nav aria-label="Borrowing logs pagination">
                                    <ul className="pagination shadow-sm mb-0">
                                        <li className={`page-item ${safePage === 1 ? "disabled" : ""}`}>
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
                                                Page {safePage} of {totalPages}
                                            </span>
                                        </li>
                                        <li className={`page-item ${safePage === totalPages ? "disabled" : ""}`}>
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
        </div>
    );
}

export default BorrowingLog;

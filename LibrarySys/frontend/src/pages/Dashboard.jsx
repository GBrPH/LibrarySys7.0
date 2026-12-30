import React, { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import Navbar from "../Navbar";
import LoadingSpinner from "../components/LoadingSpinner";
import "bootstrap/dist/css/bootstrap.min.css";

const getStatusPriority = (statusInfo) => {
    if (statusInfo.isCurrentlyOverdue) return 0; // Overdue first
    if (statusInfo.isDueSoon) return 1;          // Due Soon second
    if (!statusInfo.isReturned) return 2;        // Active third
    return 3;                                    // Returned / Returned Late last
};

function Dashboard() {
    const navigate = useNavigate();
    const [isLoading, setIsLoading] = useState(true);
    const [stats, setStats] = useState({ books: 0, users: 0, borrowed: 0, overdue: 0 });
    const [recentLogs, setRecentLogs] = useState([]);
    const [filters, setFilters] = useState({ status: "All", search: "" });
    const [returnMessage, setReturnMessage] = useState({ text: "", type: "" });
    const [processingId, setProcessingId] = useState(null);
    const [allBooks, setAllBooks] = useState([]);
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

    const [inventory, setInventory] = useState({
        total: 0,
        physical: 0,
        ebook: 0,
        journal: 0,
        physicalCount: 0,
        ebookCount: 0,
        journalCount: 0
    });
    const [borrowData, setBorrowData] = useState({ activeBorrows: 0, maxLimit: 5 });

    const [currentPage, setCurrentPage] = useState(1);
    const logsPerPage = 5;

    const currentUsername = (localStorage.getItem("username") || sessionStorage.getItem("username"))?.trim() || "";
    const roleString = (localStorage.getItem("role") || sessionStorage.getItem("role"))?.toUpperCase() || "";
    const isPrivilegedUser = roleString.includes("LIBRARIAN") || roleString.includes("ADMIN") || currentUsername.toUpperCase() === "HMIR";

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

    const fetchDashboardData = useCallback(async (silent = false) => {
        if (!silent) setIsLoading(true);
        const token = (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim();
        if (!token) {
            navigate("/login");
            return;
        }

        const headers = { Authorization: `Bearer ${token}` };
        let books = [];
        let users = [];
        let logs = [];

        try {
            const booksRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/Book/GetAllBooks`, { headers });
            books = Array.isArray(booksRes.data) ? booksRes.data : (booksRes.data?.$values || booksRes.data?.books || booksRes.data?.data || []);
            setAllBooks(books);

            let pCount = 0;
            let eCount = 0;
            let jCount = 0;
            books.forEach(b => {
                const bType = String(b.type || b.Type || "Physical Book").trim().toLowerCase();
                if (bType === "ebook" || bType === "e-book") eCount++;
                else if (bType === "journal") jCount++;
                else pCount++;
            });

            const total = books.length;
            setInventory({
                total,
                physical: total > 0 ? Math.round((pCount / total) * 100) : 0,
                ebook: total > 0 ? Math.round((eCount / total) * 100) : 0,
                journal: total > 0 ? Math.round((jCount / total) * 100) : 0,
                physicalCount: pCount,
                ebookCount: eCount,
                journalCount: jCount
            });
        } catch (err) {
            console.error("Books fetch failed:", err);
        }

        if (isPrivilegedUser) {
            try {
                const usersRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/User/GetAllUsers`, { headers });
                users = Array.isArray(usersRes.data) ? usersRes.data : (usersRes.data?.$values || usersRes.data?.users || usersRes.data?.data || []);
            } catch (err) {
                console.warn("Users fetch restricted.");
            }
        }

        try {
            const logsRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/BorrowingLog/GetAllLog`, { headers });
            let fetchedLogs = Array.isArray(logsRes.data) ? logsRes.data : (logsRes.data?.$values || logsRes.data?.logs || logsRes.data?.data || []);

            if (!isPrivilegedUser) {
                fetchedLogs = fetchedLogs.filter(log => {
                    const uName = log.username || log.Username || "";
                    return uName.toLowerCase() === currentUsername.toLowerCase();
                });
            }

            logs = [...fetchedLogs].sort((a, b) => {
                const dateA = new Date(a.borrowDate || a.BorrowDate || 0);
                const dateB = new Date(b.borrowDate || b.BorrowDate || 0);
                return dateB - dateA;
            });
        } catch (err) {
            console.error("Logs fetch failed:", err);
        }

        setStats({
            books: books.length,
            users: users.length,
            borrowed: logs.filter(l => !getLogStatusInfo(l).isReturned).length,
            overdue: logs.filter(l => getLogStatusInfo(l).isCurrentlyOverdue).length
        });

        setRecentLogs(logs);

        if (!isPrivilegedUser && currentUsername) {
            try {
                const countRes = await axios.get(`${process.env.REACT_APP_API_URL}/api/Borrow/ActiveCount/${currentUsername}`, { headers });
                setBorrowData(countRes.data);
            } catch (err) {
                console.error("Failed to fetch borrow count", err);
            }
        }

        if (!silent) setIsLoading(false);
    }, [currentUsername, getLogStatusInfo, isPrivilegedUser, navigate]);

    useEffect(() => {
        fetchDashboardData();
    }, [fetchDashboardData]);

    useEffect(() => {
        setCurrentPage(1);
    }, [filters]);

    const handleReturn = async (log) => {
        const bId = log.bookId || log.BookId;
        const bTitle = log.bookTitle || log.BookTitle;
        const matchedBook = allBooks.find(b => (b.title || b.Title) === bTitle);
        const targetBookId = bId || matchedBook?.id || matchedBook?.Id;
        const uName = log.username || log.Username;
        const logId = log.id || log.Id;

        setProcessingId(logId);
        setReturnMessage({ text: "", type: "" });

        const token = (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim();
        if (!token) {
            navigate("/login");
            return;
        }

        try {
            const response = await axios.post(
                `${process.env.REACT_APP_API_URL}/api/Borrow/ReturnBook`,
                { bookId: targetBookId, username: uName },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            setReturnMessage({
                text: response.data?.message || `"${bTitle}" returned successfully!`,
                type: "success"
            });
            await fetchDashboardData(true);
        } catch (err) {
            setReturnMessage({
                text: err.response?.data?.message || "Failed to return book.",
                type: "danger"
            });
        } finally {
            setProcessingId(null);
        }
    };

    const filteredLogs = recentLogs
        .filter(log => {
            const { isReturned, isCurrentlyOverdue } = getLogStatusInfo(log);

            if (filters.status === "Active" && (isReturned || isCurrentlyOverdue)) return false;
            if (filters.status === "Returned" && !isReturned) return false;
            if (filters.status === "Overdue" && !isCurrentlyOverdue) return false;

            const uName = String(log.username || log.Username || "");
            const bTitle = String(log.bookTitle || log.BookTitle || "");

            if (filters.search && !(
                uName.toLowerCase().includes(filters.search.toLowerCase()) ||
                bTitle.toLowerCase().includes(filters.search.toLowerCase())
            )) return false;

            return true;
        })
        .sort((a, b) => {
            const statusA = getLogStatusInfo(a);
            const statusB = getLogStatusInfo(b);
            const priorityA = getStatusPriority(statusA);
            const priorityB = getStatusPriority(statusB);

            if (priorityA !== priorityB) {
                return priorityA - priorityB;
            }

            if (priorityA === 0 || priorityA === 1) {
                const dueA = statusA.dueDateObj ? statusA.dueDateObj.getTime() : Number.MAX_SAFE_INTEGER;
                const dueB = statusB.dueDateObj ? statusB.dueDateObj.getTime() : Number.MAX_SAFE_INTEGER;
                if (dueA !== dueB) return dueA - dueB;
            }

            const borrowA = new Date(a.borrowDate || a.BorrowDate || 0).getTime() || 0;
            const borrowB = new Date(b.borrowDate || b.BorrowDate || 0).getTime() || 0;
            return borrowB - borrowA;
        });

    const totalPages = Math.max(1, Math.ceil(filteredLogs.length / logsPerPage));
    const safePage = Math.min(currentPage, totalPages);
    const startIndex = (safePage - 1) * logsPerPage;
    const paginatedLogs = filteredLogs.slice(startIndex, startIndex + logsPerPage);
    const showingStart = filteredLogs.length === 0 ? 0 : startIndex + 1;
    const showingEnd = Math.min(safePage * logsPerPage, filteredLogs.length);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    const progressPercentage = borrowData.maxLimit > 0
        ? Math.min(100, (borrowData.activeBorrows / borrowData.maxLimit) * 100)
        : 0;

    const physicalWidth = inventory.total > 0 ? (inventory.physicalCount / inventory.total) * 100 : 0;
    const ebookWidth = inventory.total > 0 ? (inventory.ebookCount / inventory.total) * 100 : 0;
    const journalWidth = inventory.total > 0 ? (inventory.journalCount / inventory.total) * 100 : 0;

    const physicalStop = physicalWidth;
    const ebookStop = inventory.total > 0 ? ((inventory.physicalCount + inventory.ebookCount) / inventory.total) * 100 : 0;
    const donutBackground = inventory.total > 0
        ? `conic-gradient(#4361ee 0% ${physicalStop}%, #4cc9f0 ${physicalStop}% ${ebookStop}%, #f72585 ${ebookStop}% 100%)`
        : "#e2e8f0";

    const handleOverdueCardActivate = () => {
        if (isPrivilegedUser) {
            navigate("/borrowing-log?status=Overdue");
        }
    };

    const handleOverdueCardKeyDown = (e) => {
        if (!isPrivilegedUser) return;
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            navigate("/borrowing-log?status=Overdue");
        }
    };

    return (
        <div className="p-0 min-vh-100">
            <Navbar activePage="dashboard" />

            <main id="main-content" className="container-fluid py-3 py-md-4 px-3 px-md-4">
                <div className="row g-2 g-md-4 align-items-start">
                    {/* Collapsible Filter Sidebar on Phone (< 768px) */}
                    <div className="col-12 col-md-3 col-lg-2">
                        <aside
                            aria-label="Dashboard filters"
                            className="p-3 p-md-4 glass-panel filter-sidebar border-0 shadow text-start"
                        >
                            <div className="d-flex align-items-center justify-content-between mb-md-3">
                                <h2 className="h6 fw-bold mb-0">Filters</h2>
                                <button
                                    type="button"
                                    className="btn btn-outline-primary btn-sm d-md-none"
                                    aria-expanded={mobileFiltersOpen}
                                    aria-controls="dashboard-filter-fields"
                                    onClick={() => setMobileFiltersOpen(prev => !prev)}
                                >
                                    {mobileFiltersOpen ? "Hide" : "Show"}
                                </button>
                            </div>

                            <div
                                id="dashboard-filter-fields"
                                className={`${mobileFiltersOpen ? "d-block mt-3" : "d-none"} d-md-block`}
                            >
                                <div className="mb-3">
                                    <label htmlFor="dashboard-status-filter" className="form-label small fw-bold">
                                        STATUS
                                    </label>
                                    <select
                                        id="dashboard-status-filter"
                                        className="form-select"
                                        value={filters.status}
                                        onChange={e => setFilters({ ...filters, status: e.target.value })}
                                    >
                                        <option value="All">All</option>
                                        <option value="Active">Active</option>
                                        <option value="Returned">Returned</option>
                                        <option value="Overdue">Overdue</option>
                                    </select>
                                </div>
                                <button
                                    type="button"
                                    className="btn btn-primary w-100 mt-1"
                                    onClick={() => setFilters({ status: "All", search: "" })}
                                >
                                    Reset Filters
                                </button>

                                {!isPrivilegedUser && (
                                    <div className="mt-4 pt-4 border-top" style={{ borderColor: "rgba(30, 41, 59, 0.15)" }}>
                                        <h3 className="h6 fw-bold mb-3 small">MY BORROWING LIMIT</h3>
                                        <div className="d-flex justify-content-between align-items-end mb-2">
                                            <div className="h3 fw-bold mb-0 text-primary">
                                                {isLoading ? (
                                                    <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                                                ) : (
                                                    borrowData.activeBorrows
                                                )}{" "}
                                                <span className="fs-6 opacity-75">/ {borrowData.maxLimit}</span>
                                            </div>
                                        </div>
                                        <div className="progress mt-2" style={{ height: "6px", borderRadius: "10px", backgroundColor: "rgba(0,0,0,0.1)" }}>
                                            <div
                                                className={`progress-bar ${progressPercentage >= 100 ? "bg-danger" : "bg-primary"}`}
                                                role="progressbar"
                                                style={{ width: `${isLoading ? 0 : progressPercentage}%`, transition: "width 0.5s ease" }}
                                                aria-valuenow={borrowData.activeBorrows}
                                                aria-valuemin={0}
                                                aria-valuemax={borrowData.maxLimit}
                                            ></div>
                                        </div>
                                        {!isLoading && progressPercentage >= 100 && (
                                            <small className="text-danger mt-2 d-block fw-semibold" style={{ fontSize: "0.75rem" }}>
                                                Limit reached. Return a book to borrow again.
                                            </small>
                                        )}
                                    </div>
                                )}
                            </div>
                        </aside>
                    </div>

                    <div className="col-12 col-md-9 col-lg-10 d-flex flex-column min-w-0">
                        {/* Header */}
                        <div className="d-flex align-items-center justify-content-between mb-2 mb-md-4">
                            <h1 className="h2 fw-bold mb-0 text-white text-start">
                                {isPrivilegedUser ? "Dashboard" : "My Dashboard"}
                            </h1>
                        </div>

                        {returnMessage.text && (
                            <div
                                className={`alert alert-${returnMessage.type} alert-dismissible fade show text-start`}
                                role="alert"
                            >
                                {returnMessage.text}
                                <button
                                    type="button"
                                    className="btn-close"
                                    aria-label="Dismiss notification"
                                    onClick={() => setReturnMessage({ text: "", type: "" })}
                                ></button>
                            </div>
                        )}

                        {/* Four Stat Cards (1x4 compact strip on phones, 4 full cards on md+) */}
                        <div className="row g-1 g-md-3 mb-2 mb-md-4">
                            <div className="col-3">
                                <div
                                    className="card border-0 text-white p-3 shadow-sm h-100 text-start stat-card-compact"
                                    style={{ background: "linear-gradient(135deg, #4361ee 0%, #3a0ca3 100%)", borderRadius: "16px" }}
                                >
                                    <small className="text-white-50 fw-bold stat-card-label">
                                        <span className="d-none d-md-inline">Total </span>Books
                                    </small>
                                    <div className="h2 fw-bold my-2 stat-card-value">
                                        {isLoading ? (
                                            <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                                        ) : (
                                            stats.books
                                        )}
                                    </div>
                                    <small className="d-none d-md-block text-white-50">Items in Library</small>
                                </div>
                            </div>

                            <div className="col-3">
                                <div
                                    className="card border-0 p-3 shadow-sm h-100 glass-panel text-start stat-card-compact"
                                    style={{ borderRadius: "16px" }}
                                >
                                    <small className="fw-bold opacity-75 stat-card-label">
                                        <span className="d-none d-md-inline">Total </span>Users
                                    </small>
                                    <div className="h2 fw-bold my-2 text-dark stat-card-value">
                                        {isLoading ? (
                                            <span className="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true"></span>
                                        ) : isPrivilegedUser ? (
                                            stats.users
                                        ) : (
                                            "—"
                                        )}
                                    </div>
                                    <small className="d-none d-md-block text-success fw-bold">
                                        {isPrivilegedUser ? "Active Members" : "Restricted Access"}
                                    </small>
                                </div>
                            </div>

                            <div className="col-3">
                                <div
                                    className="card border-0 p-3 shadow-sm h-100 glass-panel text-start stat-card-compact"
                                    style={{ borderRadius: "16px" }}
                                >
                                    <small className="fw-bold opacity-75 stat-card-label">Borrowed</small>
                                    <div className="h2 fw-bold my-2 text-warning stat-card-value">
                                        {isLoading ? (
                                            <span className="spinner-border spinner-border-sm text-warning" role="status" aria-hidden="true"></span>
                                        ) : (
                                            stats.borrowed
                                        )}
                                    </div>
                                    <small className="d-none d-md-block opacity-75">
                                        {isPrivilegedUser ? "Out for Reading" : "My Active Borrows"}
                                    </small>
                                </div>
                            </div>

                            <div className="col-3">
                                <div
                                    role={isPrivilegedUser ? "button" : undefined}
                                    tabIndex={isPrivilegedUser ? 0 : undefined}
                                    aria-label={isPrivilegedUser ? `View ${stats.overdue} overdue loans in Borrowing Log` : undefined}
                                    className={`card border-0 p-3 shadow-sm h-100 glass-panel text-start stat-card-compact ${isPrivilegedUser ? "stat-card-overdue-tap" : ""}`}
                                    style={{
                                        borderRadius: "16px",
                                        cursor: isPrivilegedUser ? "pointer" : "default",
                                        transition: "transform 0.15s ease"
                                    }}
                                    onClick={handleOverdueCardActivate}
                                    onKeyDown={handleOverdueCardKeyDown}
                                    title={isPrivilegedUser ? "View current overdue logs" : undefined}
                                >
                                    <small className="fw-bold opacity-75 stat-card-label">Overdue</small>
                                    <div className="h2 fw-bold my-2 text-danger stat-card-value">
                                        {isLoading ? (
                                            <span className="spinner-border spinner-border-sm text-danger" role="status" aria-hidden="true"></span>
                                        ) : (
                                            stats.overdue
                                        )}
                                    </div>
                                    <small className="d-none d-md-block text-danger fw-bold">
                                        {isPrivilegedUser ? "Action Needed →" : "My Overdue Books"}
                                    </small>
                                </div>
                            </div>
                        </div>

                        <div className="row g-2 g-md-4 align-items-start">
                            {/* Inventory Breakdown */}
                            <div className="col-12 col-lg-4">
                                <div
                                    className="card border-0 p-3 p-md-4 shadow-sm glass-panel h-100 text-start inventory-card-compact"
                                    style={{ borderRadius: "16px" }}
                                >
                                    {/* Mobile (< 768px): slim percentage-only strip + mini segmented bar */}
                                    <div className="d-md-none">
                                        {isLoading ? (
                                            <div className="d-flex align-items-center gap-2">
                                                <span className="inventory-mobile-label">Inventory</span>
                                                <span className="spinner-border spinner-border-sm text-primary ms-auto" role="status" aria-hidden="true"></span>
                                            </div>
                                        ) : (
                                            <>
                                                <div className="d-flex align-items-center gap-2 mb-1">
                                                    <span className="inventory-mobile-label">Inventory</span>
                                                    <div className="inventory-mobile-bar flex-grow-1" aria-hidden="true">
                                                        {physicalWidth > 0 && (
                                                            <div style={{ width: `${physicalWidth}%`, backgroundColor: "#4361ee" }}></div>
                                                        )}
                                                        {ebookWidth > 0 && (
                                                            <div style={{ width: `${ebookWidth}%`, backgroundColor: "#4cc9f0" }}></div>
                                                        )}
                                                        {journalWidth > 0 && (
                                                            <div style={{ width: `${journalWidth}%`, backgroundColor: "#f72585" }}></div>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="d-flex justify-content-between align-items-center gap-2 inventory-mobile-legend">
                                                    <span className="d-inline-flex align-items-center gap-1">
                                                        <span className="inventory-dot" style={{ backgroundColor: "#4361ee" }} aria-hidden="true"></span>
                                                        Books <strong>{inventory.physical}%</strong>
                                                    </span>
                                                    <span className="d-inline-flex align-items-center gap-1">
                                                        <span className="inventory-dot" style={{ backgroundColor: "#4cc9f0" }} aria-hidden="true"></span>
                                                        eBooks <strong>{inventory.ebook}%</strong>
                                                    </span>
                                                    <span className="d-inline-flex align-items-center gap-1">
                                                        <span className="inventory-dot" style={{ backgroundColor: "#f72585" }} aria-hidden="true"></span>
                                                        Journals <strong>{inventory.journal}%</strong>
                                                    </span>
                                                </div>
                                            </>
                                        )}
                                    </div>

                                    {/* Tablet & Desktop (>= 768px): full donut chart + counts */}
                                    <div className="d-none d-md-block">
                                        <h2 className="h5 fw-bold text-dark mb-4">Inventory Breakdown</h2>

                                        {isLoading ? (
                                            <div className="d-flex justify-content-center align-items-center w-100" style={{ minHeight: "130px" }}>
                                                <div className="spinner-border text-primary" role="status" style={{ width: "3rem", height: "3rem" }}>
                                                    <span className="visually-hidden">Loading...</span>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="d-flex flex-wrap align-items-center justify-content-center justify-content-sm-between gap-3">
                                                <div
                                                    className="position-relative d-flex align-items-center justify-content-center flex-shrink-0"
                                                    aria-hidden="true"
                                                    style={{
                                                        width: "130px",
                                                        height: "130px",
                                                        borderRadius: "50%",
                                                        background: donutBackground
                                                    }}
                                                >
                                                    <div
                                                        className="bg-white rounded-circle d-flex flex-column align-items-center justify-content-center shadow-sm"
                                                        style={{ width: "90px", height: "90px" }}
                                                    >
                                                        <span className="h5 fw-bold mb-0 text-dark">{inventory.total}</span>
                                                        <small className="text-muted" style={{ fontSize: "0.65rem" }}>Total Items</small>
                                                    </div>
                                                </div>

                                                <div className="d-flex flex-column gap-2 flex-grow-1" style={{ minWidth: "145px" }}>
                                                    <div className="d-flex justify-content-between align-items-center gap-2">
                                                        <span className="small text-muted">
                                                            <span className="badge bg-primary rounded-circle me-1" aria-hidden="true">•</span>
                                                            Books
                                                        </span>
                                                        <span className="fw-bold small text-nowrap">
                                                            {inventory.physicalCount} ({inventory.physical}%)
                                                        </span>
                                                    </div>
                                                    <div className="d-flex justify-content-between align-items-center gap-2">
                                                        <span className="small text-muted">
                                                            <span className="badge bg-info rounded-circle me-1" aria-hidden="true">•</span>
                                                            eBooks
                                                        </span>
                                                        <span className="fw-bold small text-nowrap">
                                                            {inventory.ebookCount} ({inventory.ebook}%)
                                                        </span>
                                                    </div>
                                                    <div className="d-flex justify-content-between align-items-center gap-2">
                                                        <span className="small text-muted">
                                                            <span className="badge bg-danger rounded-circle me-1" aria-hidden="true">•</span>
                                                            Journals
                                                        </span>
                                                        <span className="fw-bold small text-nowrap">
                                                            {inventory.journalCount} ({inventory.journal}%)
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Recent Activity */}
                            <div className="col-12 col-lg-8 min-w-0">
                                <div className="card border-0 p-3 p-md-4 shadow-sm h-100 glass-panel text-start" style={{ borderRadius: "16px" }}>
                                    <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
                                        <h2 className="h5 fw-bold text-dark mb-0 me-auto">
                                            {isPrivilegedUser ? "Recent Activity" : "My Borrowing History"}
                                        </h2>
                                        <div
                                            className="d-flex align-items-center gap-2 flex-grow-1"
                                            style={{ maxWidth: isPrivilegedUser ? "360px" : "280px", minWidth: "220px" }}
                                        >
                                            <div className="flex-grow-1" style={{ minWidth: 0 }}>
                                                <label htmlFor="dashboard-search-input" className="visually-hidden">
                                                    Search borrowing logs by username or book title
                                                </label>
                                                <input
                                                    id="dashboard-search-input"
                                                    type="search"
                                                    className="form-control form-control-sm"
                                                    placeholder="Search borrower or book..."
                                                    value={filters.search}
                                                    onChange={e => setFilters({ ...filters, search: e.target.value })}
                                                />
                                            </div>
                                            {isPrivilegedUser && (
                                                <Link to="/borrowing-log" className="btn btn-sm btn-outline-secondary rounded-pill px-3 flex-shrink-0">
                                                    View All
                                                </Link>
                                            )}
                                        </div>
                                    </div>

                                    {/* Mobile-only status row color legend */}
                                    {!isLoading && (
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
                                    )}

                                    <div className="table-responsive">
                                        {isLoading ? (
                                            <LoadingSpinner />
                                        ) : (
                                            <table className="table table-hover align-middle text-start mb-0 dashboard-activity-table">
                                                <thead>
                                                    <tr className="small fw-bold text-nowrap">
                                                        <th scope="col" className="col-user text-center text-md-start">User</th>
                                                        <th scope="col" className="col-book">Book</th>
                                                        <th scope="col" className="col-date d-none d-md-table-cell">Borrow Date</th>
                                                        <th scope="col" className="col-date d-none d-md-table-cell">Due Date</th>
                                                        <th scope="col" className="col-status d-none d-md-table-cell">Status</th>
                                                        <th scope="col" className="col-action text-center text-md-start">Action</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {paginatedLogs.length > 0 ? (
                                                        paginatedLogs.map(log => {
                                                            const logId = log.id || log.Id;
                                                            const username = log.username || log.Username;
                                                            const bookTitle = log.bookTitle || log.BookTitle;
                                                            const borrowDate = log.borrowDate || log.BorrowDate;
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
                                                                    <td className="col-user">
                                                                        <div className="d-flex flex-column flex-md-row align-items-center gap-1 gap-md-2">
                                                                            <div
                                                                                aria-hidden="true"
                                                                                className="bg-primary text-white fw-bold rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 activity-avatar"
                                                                            >
                                                                                {username ? username.charAt(0).toUpperCase() : "U"}
                                                                            </div>
                                                                            <span
                                                                                className="fw-semibold text-dark text-truncate activity-username text-center text-md-start"
                                                                                title={username}
                                                                            >
                                                                                {username}
                                                                            </span>
                                                                        </div>
                                                                    </td>
                                                                    <td className="col-book book-title-cell" title={bookTitle}>
                                                                        {bookTitle}
                                                                        <span className="d-md-none visually-hidden">
                                                                            {" "}— Status: {statusLabel}
                                                                        </span>
                                                                    </td>
                                                                    <td className="d-none d-md-table-cell text-nowrap">
                                                                        {borrowDate ? new Date(borrowDate).toLocaleDateString() : "N/A"}
                                                                    </td>
                                                                    <td className="d-none d-md-table-cell text-nowrap">
                                                                        <span className={`fw-semibold ${isCurrentlyOverdue ? "text-danger" : isDueSoon ? "text-warning" : ""}`}>
                                                                            {dueDateObj ? dueDateObj.toLocaleDateString() : "N/A"}
                                                                        </span>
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
                                                                    <td className="col-action text-center text-md-start text-nowrap">
                                                                        {!isReturned ? (
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => handleReturn(log)}
                                                                                disabled={processingId === logId}
                                                                                aria-label={`Return ${bookTitle} borrowed by ${username}`}
                                                                                className={`btn btn-sm fw-bold activity-return-btn ${isCurrentlyOverdue ? "btn-danger" : "btn-outline-primary bg-white"}`}
                                                                            >
                                                                                {processingId === logId ? "..." : "Return"}
                                                                            </button>
                                                                        ) : (
                                                                            <span className="text-muted small">—</span>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })
                                                    ) : (
                                                        <tr>
                                                            <td colSpan={6} className="text-center text-muted py-4">
                                                                No borrowing activity found.
                                                            </td>
                                                        </tr>
                                                    )}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>

                                    {!isLoading && (
                                        <div
                                            className="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3 pt-3 border-top"
                                            style={{ borderColor: "rgba(30, 41, 59, 0.15)" }}
                                        >
                                            <span className="small text-muted fw-semibold">
                                                Showing {showingStart} to {showingEnd} of {filteredLogs.length} entries
                                            </span>

                                            {totalPages > 1 && (
                                                <nav
                                                    aria-label="Recent borrowing activity pagination"
                                                    className="d-flex flex-wrap align-items-center gap-2"
                                                >
                                                    <span className="small text-muted fw-semibold">
                                                        Page {safePage} of {totalPages}
                                                    </span>
                                                    <div className="btn-group shadow-sm">
                                                        <button
                                                            type="button"
                                                            className="btn btn-outline-primary btn-sm px-3 bg-white"
                                                            disabled={safePage === 1}
                                                            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                                        >
                                                            Previous
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="btn btn-outline-primary btn-sm px-3 bg-white"
                                                            disabled={safePage === totalPages}
                                                            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                                        >
                                                            Next
                                                        </button>
                                                    </div>
                                                </nav>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}

export default Dashboard;

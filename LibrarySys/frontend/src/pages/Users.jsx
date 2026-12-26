import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import Navbar from "../Navbar";
import LoadingSpinner from "../components/LoadingSpinner";
import "bootstrap/dist/css/bootstrap.min.css";

function Users() {
    const navigate = useNavigate();
    const [users, setUsers] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [viewMode, setViewMode] = useState("list");
    const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
    const currentUsername = (localStorage.getItem("username") || sessionStorage.getItem("username"))?.trim();

    const [filters, setFilters] = useState({
        role: "All",
        active: "All",
        loggedIn: "All",
        username: "",
        fullName: "",
        search: ""
    });

    const [currentPage, setCurrentPage] = useState(1);
    const pageSize = 10;

    useEffect(() => {
        setIsLoading(true);
        const token = (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim();
        if (!token) {
            navigate("/login");
            return;
        }

        const baseUrl = process.env.REACT_APP_API_URL || "";

        axios.get(`${baseUrl}/api/User/GetAllUsers`, {
            headers: { Authorization: `Bearer ${token}` }
        })
            .then(res => {
                if (Array.isArray(res.data)) {
                    setUsers(res.data);
                } else if (res.data && typeof res.data === "object") {
                    const firstArray = Object.values(res.data).find(val => Array.isArray(val));
                    setUsers(firstArray || []);
                } else {
                    setUsers([]);
                }
            })
            .catch(err => console.error("Error fetching users:", err))
            .finally(() => setIsLoading(false));
    }, [navigate]);

    useEffect(() => {
        setCurrentPage(1);
    }, [filters]);

    const isUserOnline = (user) => {
        if (!user) return false;
        const isLoggedIn = user.isLoggedIn ?? user.IsLoggedIn ?? false;
        const uName = String(user.username || user.Username || "");
        return (
            isLoggedIn ||
            (currentUsername && uName.toLowerCase() === currentUsername.toLowerCase())
        );
    };

    const filteredUsers = users.filter(user => {
        const uRole = String(user.role || user.Role || "");
        const uActive = user.isActive ?? user.IsActive ?? true;
        const uName = String(user.username || user.Username || "");
        const fName = String(user.fullName || user.FullName || "");

        if (filters.role !== "All" && uRole.toLowerCase() !== filters.role.toLowerCase()) return false;
        if (filters.active === "Active" && !uActive) return false;
        if (filters.active === "Inactive" && uActive) return false;

        const online = isUserOnline(user);
        if (filters.loggedIn === "Online" && !online) return false;
        if (filters.loggedIn === "Offline" && online) return false;

        if (filters.username && !uName.toLowerCase().includes(filters.username.toLowerCase())) return false;
        if (filters.fullName && !fName.toLowerCase().includes(filters.fullName.toLowerCase())) return false;

        if (filters.search) {
            const s = filters.search.toLowerCase();
            if (!fName.toLowerCase().includes(s) && !uName.toLowerCase().includes(s)) return false;
        }

        return true;
    });

    const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
    const safePage = Math.min(currentPage, totalPages);
    const paginatedUsers = filteredUsers.slice((safePage - 1) * pageSize, safePage * pageSize);

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    return (
        <div className="p-0 min-vh-100">
            <Navbar activePage="users" />

            <main id="main-content" className="container-fluid py-3 py-md-4 px-3 px-md-4">
                <div className="row g-3 g-md-4 align-items-start">
                    {/* Collapsible Filter Sidebar on Phone (< 768px) */}
                    <div className="col-12 col-md-4 col-lg-3 col-xl-2">
                        <aside
                            aria-label="User filters"
                            className="p-3 p-md-4 glass-panel filter-sidebar border-0 shadow text-start"
                        >
                            <div className="d-flex align-items-center justify-content-between mb-md-3">
                                <h2 className="h6 fw-bold mb-0">Filters</h2>
                                <button
                                    type="button"
                                    className="btn btn-outline-primary btn-sm d-md-none"
                                    aria-expanded={mobileFiltersOpen}
                                    aria-controls="user-filter-fields"
                                    onClick={() => setMobileFiltersOpen(prev => !prev)}
                                >
                                    {mobileFiltersOpen ? "Hide" : "Show"}
                                </button>
                            </div>

                            <div
                                id="user-filter-fields"
                                className={`${mobileFiltersOpen ? "d-block mt-3" : "d-none"} d-md-block`}
                            >
                                <div className="mb-3">
                                    <label htmlFor="user-filter-role" className="form-label small fw-bold">
                                        ROLE
                                    </label>
                                    <select
                                        id="user-filter-role"
                                        className="form-select shadow-none"
                                        value={filters.role}
                                        onChange={e => setFilters({ ...filters, role: e.target.value })}
                                    >
                                        <option>All</option>
                                        <option>Librarian</option>
                                        <option>Faculty</option>
                                        <option>Student</option>
                                        <option>Borrower</option>
                                    </select>
                                </div>

                                <div className="mb-3">
                                    <label htmlFor="user-filter-active" className="form-label small fw-bold">
                                        ACTIVE STATUS
                                    </label>
                                    <select
                                        id="user-filter-active"
                                        className="form-select shadow-none"
                                        value={filters.active}
                                        onChange={e => setFilters({ ...filters, active: e.target.value })}
                                    >
                                        <option>All</option>
                                        <option>Active</option>
                                        <option>Inactive</option>
                                    </select>
                                </div>

                                <div className="mb-3">
                                    <label htmlFor="user-filter-logged-in" className="form-label small fw-bold">
                                        LOGGED IN
                                    </label>
                                    <select
                                        id="user-filter-logged-in"
                                        className="form-select shadow-none"
                                        value={filters.loggedIn}
                                        onChange={e => setFilters({ ...filters, loggedIn: e.target.value })}
                                    >
                                        <option>All</option>
                                        <option>Online</option>
                                        <option>Offline</option>
                                    </select>
                                </div>

                                <button
                                    type="button"
                                    className="btn btn-primary w-100 mt-2"
                                    onClick={() => setFilters({ role: "All", active: "All", loggedIn: "All", username: "", fullName: "", search: "" })}
                                >
                                    Reset Filters
                                </button>
                            </div>
                        </aside>
                    </div>

                    <div className="col-12 col-md-8 col-lg-9 col-xl-10 d-flex flex-column min-w-0">
                        <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center justify-content-between gap-3 mb-4">
                            <div className="d-flex flex-column flex-sm-row align-items-stretch align-items-sm-center gap-2 gap-sm-3 flex-grow-1">
                                <h1 className="h5 fw-bold mb-0 text-nowrap text-white">
                                    Users <span className="text-white-50 fw-normal">({filteredUsers.length} total)</span>
                                </h1>

                                <div className="input-group flex-grow-1" style={{ maxWidth: "480px" }}>
                                    <label htmlFor="user-search-input" className="visually-hidden">
                                        Search users by full name or username
                                    </label>
                                    <input
                                        id="user-search-input"
                                        type="search"
                                        className="form-control shadow-none bg-white text-dark border-0"
                                        placeholder="Search users..."
                                        value={filters.search}
                                        onChange={e => setFilters({ ...filters, search: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="d-flex flex-wrap align-items-center justify-content-end gap-2">
                                <Link
                                    to="/add-user"
                                    className="btn btn-primary fw-semibold text-nowrap shadow-sm"
                                >
                                    + Add User
                                </Link>
                                <div className="btn-group" role="group" aria-label="User layout view">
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

                        <div className="flex-grow-1 d-flex flex-column">
                            {isLoading ? (
                                <div className="card border-0 shadow flex-grow-1 glass-panel d-flex justify-content-center align-items-center p-5">
                                    <LoadingSpinner />
                                </div>
                            ) : viewMode === "list" ? (
                                <div className="card border-0 shadow flex-grow-1 glass-panel text-start">
                                    <div className="card-body p-3 p-md-4">
                                        {/* Mobile-only user status color legend */}
                                        <div
                                            className="d-flex d-md-none flex-wrap align-items-center gap-2 mb-3 mobile-status-legend"
                                            aria-label="Row status color legend"
                                        >
                                            <span className="legend-item">
                                                <span className="legend-swatch swatch-online" aria-hidden="true"></span>
                                                Online
                                            </span>
                                            <span className="legend-item">
                                                <span className="legend-swatch swatch-offline" aria-hidden="true"></span>
                                                Offline
                                            </span>
                                            <span className="legend-item">
                                                <span className="legend-swatch swatch-inactive" aria-hidden="true"></span>
                                                Inactive
                                            </span>
                                        </div>

                                        <div className="table-responsive">
                                            <table className="table table-hover align-middle mb-0 users-compact-table">
                                                <thead>
                                                    <tr className="small fw-bold text-nowrap">
                                                        <th scope="col" className="d-none d-md-table-cell col-id">ID</th>
                                                        <th scope="col" className="col-user-main">FULL NAME</th>
                                                        <th scope="col" className="d-none d-md-table-cell col-username">USERNAME</th>
                                                        <th scope="col" className="col-user-role text-center text-md-start">ROLE</th>
                                                        <th scope="col" className="d-none d-md-table-cell col-active">ACTIVE</th>
                                                        <th scope="col" className="d-none d-md-table-cell col-online">LOGGED IN</th>
                                                        <th scope="col" className="col-user-actions text-center text-md-start">ACTIONS</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {paginatedUsers.map(user => {
                                                        const userId = user.id || user.Id;
                                                        const fullName = user.fullName || user.FullName || "User";
                                                        const username = user.username || user.Username || "";
                                                        const role = user.role || user.Role || "";
                                                        const isActive = user.isActive ?? user.IsActive ?? true;
                                                        const online = isUserOnline(user);

                                                        let rowStatusClass = "status-row-offline";
                                                        let statusLabel = "Active, Offline";
                                                        if (!isActive) {
                                                            rowStatusClass = "status-row-inactive";
                                                            statusLabel = online ? "Inactive, Online" : "Inactive, Offline";
                                                        } else if (online) {
                                                            rowStatusClass = "status-row-online";
                                                            statusLabel = "Active, Online";
                                                        }

                                                        return (
                                                            <tr key={userId} className={rowStatusClass}>
                                                                <td className="d-none d-md-table-cell fw-semibold text-nowrap">
                                                                    {userId}
                                                                </td>
                                                                <td className="col-user-main">
                                                                    <div className="d-flex flex-column flex-sm-row align-items-start align-items-sm-center gap-1 gap-sm-2">
                                                                        <div
                                                                            aria-hidden="true"
                                                                            className="bg-primary text-white fw-bold rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 activity-avatar"
                                                                        >
                                                                            {fullName.charAt(0).toUpperCase()}
                                                                        </div>
                                                                        <div className="d-flex flex-column min-w-0">
                                                                            <span className="fw-bold text-dark user-fullname-text" title={fullName}>
                                                                                {fullName}
                                                                            </span>
                                                                            {username && (
                                                                                <span className="d-md-none text-muted mobile-sub-meta text-truncate" title={`@${username}`}>
                                                                                    @{username}
                                                                                </span>
                                                                            )}
                                                                            <span className="d-md-none visually-hidden">
                                                                                {" "}— Status: {statusLabel}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                </td>
                                                                <td className="d-none d-md-table-cell text-nowrap">{username}</td>
                                                                <td className="col-user-role text-center text-md-start">
                                                                    <span className="badge bg-light text-dark border user-role-badge">
                                                                        {role}
                                                                    </span>
                                                                </td>
                                                                <td className="d-none d-md-table-cell text-nowrap">
                                                                    <span className={`badge ${isActive ? "bg-success" : "bg-secondary"}`}>
                                                                        {isActive ? "Active" : "Inactive"}
                                                                    </span>
                                                                </td>
                                                                <td className="d-none d-md-table-cell text-nowrap">
                                                                    <span className={`badge ${online ? "bg-success" : "bg-secondary"}`}>
                                                                        {online ? "Online" : "Offline"}
                                                                    </span>
                                                                </td>
                                                                <td className="col-user-actions text-center text-md-start text-nowrap">
                                                                    {/* Compact icon buttons on phone (< 768px) */}
                                                                    <div className="d-inline-flex d-md-none align-items-center gap-1">
                                                                        <Link
                                                                            to={`/users/update/${userId}`}
                                                                            className="btn btn-warning btn-sm user-action-icon-btn"
                                                                            aria-label={`Update ${fullName}`}
                                                                            title="Update"
                                                                        >
                                                                            <span aria-hidden="true">&#9998;</span>
                                                                        </Link>
                                                                        <Link
                                                                            to={`/users/delete/${userId}`}
                                                                            className="btn btn-danger btn-sm user-action-icon-btn"
                                                                            aria-label={`Delete ${fullName}`}
                                                                            title="Delete"
                                                                        >
                                                                            <span aria-hidden="true">&#128465;</span>
                                                                        </Link>
                                                                    </div>

                                                                    {/* Full text buttons on tablet & desktop (>= 768px) */}
                                                                    <div className="d-none d-md-inline-flex align-items-center gap-2">
                                                                        <Link to={`/users/update/${userId}`} className="btn btn-warning btn-sm">
                                                                            Update
                                                                        </Link>
                                                                        <Link to={`/users/delete/${userId}`} className="btn btn-danger btn-sm">
                                                                            Delete
                                                                        </Link>
                                                                    </div>
                                                                </td>
                                                            </tr>
                                                        );
                                                    })}
                                                    {filteredUsers.length === 0 && (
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
                                <div className="row g-3 g-md-4 align-content-start flex-grow-1">
                                    {paginatedUsers.map(user => {
                                        const userId = user.id || user.Id;
                                        const fullName = user.fullName || user.FullName || "User";
                                        const username = user.username || user.Username || "";
                                        const role = user.role || user.Role || "";
                                        const isActive = user.isActive ?? user.IsActive ?? true;
                                        const online = isUserOnline(user);

                                        return (
                                            <div className="col-12 col-sm-6 col-xl-4" key={userId}>
                                                <div className="card h-100 border-0 shadow-sm p-3 glass-panel text-start">
                                                    <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
                                                        <div className="d-flex align-items-center gap-3 min-w-0">
                                                            <div
                                                                aria-hidden="true"
                                                                className="bg-primary text-white fw-bold rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                                                                style={{ width: "50px", height: "50px", fontSize: "1.2rem" }}
                                                            >
                                                                {fullName.charAt(0).toUpperCase()}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <h2 className="h5 fw-bold mb-0 text-truncate" title={fullName}>
                                                                    {fullName}
                                                                </h2>
                                                                <p className="small mb-0 opacity-75 text-truncate">@{username}</p>
                                                            </div>
                                                        </div>
                                                        <span className="badge bg-light text-dark border flex-shrink-0">{role}</span>
                                                    </div>

                                                    <div className="d-flex gap-2 mb-4">
                                                        <span className={`badge ${isActive ? "bg-success" : "bg-secondary"}`}>
                                                            {isActive ? "Active" : "Inactive"}
                                                        </span>
                                                        <span className={`badge ${online ? "bg-success" : "bg-secondary"}`}>
                                                            {online ? "Online" : "Offline"}
                                                        </span>
                                                    </div>

                                                    <div className="d-flex justify-content-end align-items-center mt-auto pt-3 border-top" style={{ borderColor: "rgba(30, 41, 59, 0.15)" }}>
                                                        <div className="d-flex gap-2">
                                                            <Link
                                                                to={`/users/update/${userId}`}
                                                                className="btn btn-warning btn-sm"
                                                                aria-label={`Update ${fullName}`}
                                                                title="Update"
                                                            >
                                                                <span aria-hidden="true">&#9998;</span>
                                                            </Link>
                                                            <Link
                                                                to={`/users/delete/${userId}`}
                                                                className="btn btn-danger btn-sm"
                                                                aria-label={`Delete ${fullName}`}
                                                                title="Delete"
                                                            >
                                                                <span aria-hidden="true">&#128465;</span>
                                                            </Link>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    {filteredUsers.length === 0 && (
                                        <div className="col-12 text-center text-white py-5">No users found.</div>
                                    )}
                                </div>
                            )}
                        </div>

                        {!isLoading && totalPages > 1 && (
                            <div className="d-flex justify-content-center mt-auto pt-4 mb-2">
                                <nav aria-label="Users pagination">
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

export default Users;

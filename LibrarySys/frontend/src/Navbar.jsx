import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";

function Navbar({ activePage }) {
    const navigate = useNavigate();

    const getStoredDisplayName = () =>
        (
            localStorage.getItem("fullName") ||
            sessionStorage.getItem("fullName") ||
            localStorage.getItem("username") ||
            sessionStorage.getItem("username") ||
            "User"
        ).trim();

    const [displayName, setDisplayName] = useState(getStoredDisplayName);

    const roleString =
        (localStorage.getItem("role") || sessionStorage.getItem("role"))?.toUpperCase() || "";
    const usernameString =
        (localStorage.getItem("username") || sessionStorage.getItem("username"))?.toUpperCase() || "";
    const isPrivilegedUser =
        roleString.includes("LIBRARIAN") ||
        roleString.includes("ADMIN") ||
        usernameString === "HMIR";

    useEffect(() => {
        const syncProfileName = () => {
            setDisplayName(getStoredDisplayName());
        };

        window.addEventListener("profileUpdated", syncProfileName);
        window.addEventListener("storage", syncProfileName);
        return () => {
            window.removeEventListener("profileUpdated", syncProfileName);
            window.removeEventListener("storage", syncProfileName);
        };
    }, []);

    const handleLogout = () => {
        ["token", "username", "role", "fullName"].forEach((key) => {
            localStorage.removeItem(key);
            sessionStorage.removeItem(key);
        });
        navigate("/login");
    };

    const avatarInitial = displayName.charAt(0).toUpperCase();

    return (
        <nav
            className="navbar navbar-expand-lg navbar-dark px-4 py-3 border-bottom"
            style={{
                backgroundColor: "rgba(15, 23, 42, 0.85)",
                backdropFilter: "blur(12px)",
                borderColor: "rgba(255, 255, 255, 0.08)"
            }}
        >
            <div className="container-fluid px-0">
                <Link className="navbar-brand fw-bold text-white fs-4 me-4" to="/dashboard">
                    LibrarySys
                </Link>

                <button
                    className="navbar-toggler border-0 shadow-none"
                    type="button"
                    data-bs-toggle="collapse"
                    data-bs-target="#mainNavbar"
                    aria-controls="mainNavbar"
                    aria-expanded="false"
                    aria-label="Toggle navigation"
                >
                    <span className="navbar-toggler-icon"></span>
                </button>

                <div className="collapse navbar-collapse" id="mainNavbar">
                    <ul className="navbar-nav me-auto mb-2 mb-lg-0 gap-1">
                        <li className="nav-item">
                            <Link
                                className={`nav-link px-3 rounded-3 fw-semibold ${activePage === "dashboard"
                                        ? "active bg-primary text-white"
                                        : "text-white-50"
                                    }`}
                                to="/dashboard"
                            >
                                Dashboard
                            </Link>
                        </li>
                        <li className="nav-item">
                            <Link
                                className={`nav-link px-3 rounded-3 fw-semibold ${activePage === "books"
                                        ? "active bg-primary text-white"
                                        : "text-white-50"
                                    }`}
                                to="/books"
                            >
                                Books
                            </Link>
                        </li>
                        <li className="nav-item">
                            <Link
                                className={`nav-link px-3 rounded-3 fw-semibold ${activePage === "my-books"
                                        ? "active bg-primary text-white"
                                        : "text-white-50"
                                    }`}
                                to="/my-books"
                            >
                                My Books
                            </Link>
                        </li>
                        {isPrivilegedUser && (
                            <>
                                <li className="nav-item">
                                    <Link
                                        className={`nav-link px-3 rounded-3 fw-semibold ${activePage === "users"
                                                ? "active bg-primary text-white"
                                                : "text-white-50"
                                            }`}
                                        to="/users"
                                    >
                                        Users
                                    </Link>
                                </li>
                                <li className="nav-item">
                                    <Link
                                        className={`nav-link px-3 rounded-3 fw-semibold ${activePage === "borrowing-log" || activePage === "logs"
                                                ? "active bg-primary text-white"
                                                : "text-white-50"
                                            }`}
                                        to="/borrowing-log"
                                    >
                                        Logs
                                    </Link>
                                </li>
                            </>
                        )}
                    </ul>

                    <div className="d-flex align-items-center gap-3 mt-2 mt-lg-0">
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="btn btn-danger fw-semibold px-3 shadow-sm"
                            style={{ borderRadius: "8px" }}
                        >
                            Logout
                        </button>

                        <Link
                            to="/settings"
                            title={displayName}
                            aria-label="Account Settings"
                            className="bg-primary text-white fw-bold rounded-circle d-flex align-items-center justify-content-center text-decoration-none shadow-sm flex-shrink-0"
                            style={{
                                width: "40px",
                                height: "40px",
                                fontSize: "1rem",
                                cursor: "pointer",
                                border:
                                    activePage === "settings"
                                        ? "2px solid #ffffff"
                                        : "2px solid transparent"
                            }}
                        >
                            {avatarInitial}
                        </Link>
                    </div>
                </div>
            </div>
        </nav>
    );
}

export default Navbar;
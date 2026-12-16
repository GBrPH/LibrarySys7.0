import React, { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";

function Navbar({ activePage }) {
    const navigate = useNavigate();
    const location = useLocation();
    const [menuOpen, setMenuOpen] = useState(false);
    const toggleBtnRef = useRef(null);

    const getStoredDisplayName = () =>
        (
            localStorage.getItem("fullName") ||
            sessionStorage.getItem("fullName") ||
            localStorage.getItem("username") ||
            sessionStorage.getItem("username") ||
            "User"
        ).trim();

    const [displayName, setDisplayName] = useState(getStoredDisplayName);
    const userInitial = displayName.charAt(0).toUpperCase();

    const token = localStorage.getItem("token") || sessionStorage.getItem("token");
    const roleString = (localStorage.getItem("role") || sessionStorage.getItem("role"))?.toUpperCase() || "";
    const usernameString = (localStorage.getItem("username") || sessionStorage.getItem("username"))?.toUpperCase() || "";

    const isPrivilegedUser = roleString.includes("LIBRARIAN") || roleString.includes("ADMIN") || usernameString === "HMIR";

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

    // Close mobile menu when navigating to another page
    useEffect(() => {
        setMenuOpen(false);
    }, [location.pathname]);

    // Close mobile menu with Escape and return focus to hamburger button
    useEffect(() => {
        if (!menuOpen) return;

        const handleKeyDown = (e) => {
            if (e.key === "Escape") {
                setMenuOpen(false);
                toggleBtnRef.current?.focus();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [menuOpen]);

    const closeMenu = () => setMenuOpen(false);

    const handleLogout = () => {
        closeMenu();
        localStorage.clear();
        sessionStorage.clear();
        navigate("/login");
    };

    return (
        <nav
            aria-label="Main navigation"
            className={`curved-navbar d-flex align-items-center ${menuOpen ? "menu-open" : ""}`}
        >
            {/* Brand Logo */}
            <div className="navbar-brand-container ps-3 ps-lg-4">
                <Link
                    className="text-white fw-bold fs-4 text-decoration-none"
                    to={token ? "/dashboard" : "/login"}
                    onClick={closeMenu}
                >
                    LibrarySys
                </Link>
            </div>

            {/* Mobile Hamburger Button */}
            <button
                ref={toggleBtnRef}
                type="button"
                className="btn btn-outline-light d-lg-none ms-auto me-3 navbar-mobile-toggle"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-controls="primary-navigation"
                aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            >
                {menuOpen ? (
                    <span className="fw-bold fs-5 lh-1" aria-hidden="true">&times;</span>
                ) : (
                    <span className="fw-bold fs-5 lh-1" aria-hidden="true">&#9776;</span>
                )}
            </button>

            <ul id="primary-navigation" className="nav-links mx-lg-auto">
                <li className={activePage === "dashboard" ? "active" : ""}>
                    <Link
                        to="/dashboard"
                        onClick={closeMenu}
                        aria-current={activePage === "dashboard" ? "page" : undefined}
                    >
                        Dashboard
                    </Link>
                </li>
                <li className={activePage === "books" ? "active" : ""}>
                    <Link
                        to="/books"
                        onClick={closeMenu}
                        aria-current={activePage === "books" ? "page" : undefined}
                    >
                        Books
                    </Link>
                </li>

                {!isPrivilegedUser && (
                    <li className={activePage === "my-books" ? "active" : ""}>
                        <Link
                            to="/my-books"
                            onClick={closeMenu}
                            aria-current={activePage === "my-books" ? "page" : undefined}
                        >
                            My Books
                        </Link>
                    </li>
                )}

                {isPrivilegedUser && (
                    <li className={activePage === "users" ? "active" : ""}>
                        <Link
                            to="/users"
                            onClick={closeMenu}
                            aria-current={activePage === "users" ? "page" : undefined}
                        >
                            Users
                        </Link>
                    </li>
                )}

                {isPrivilegedUser && (
                    <li className={activePage === "borrowing-log" || activePage === "logs" ? "active" : ""}>
                        <Link
                            to="/borrowing-log"
                            onClick={closeMenu}
                            aria-current={
                                activePage === "borrowing-log" || activePage === "logs"
                                    ? "page"
                                    : undefined
                            }
                        >
                            Logs
                        </Link>
                    </li>
                )}
            </ul>

            <div className="auth-buttons ms-lg-auto pe-lg-4">
                {token ? (
                    <div className="d-flex flex-column flex-lg-row align-items-stretch align-items-lg-center gap-3 w-100">
                        <Link
                            to="/settings"
                            onClick={closeMenu}
                            title={displayName}
                            aria-label={`Account Settings (${displayName})`}
                            aria-current={activePage === "settings" ? "page" : undefined}
                            className="d-flex align-items-center gap-2 order-1 order-lg-2 text-decoration-none"
                        >
                            <div
                                aria-hidden="true"
                                className="bg-primary text-white fw-bold rounded-circle d-flex align-items-center justify-content-center shadow-sm flex-shrink-0"
                                style={{
                                    width: "40px",
                                    height: "40px",
                                    fontSize: "1.2rem",
                                    border:
                                        activePage === "settings"
                                            ? "2px solid #ffffff"
                                            : "2px solid transparent"
                                }}
                            >
                                {userInitial}
                            </div>
                            <span className="text-white fw-semibold d-lg-none">{displayName}</span>
                        </Link>

                        <button
                            type="button"
                            onClick={handleLogout}
                            className="btn btn-danger fw-semibold px-4 shadow-sm order-2 order-lg-1"
                        >
                            Logout
                        </button>
                    </div>
                ) : (
                    <div className="d-flex flex-column flex-lg-row gap-2 w-100">
                        <Link
                            className="btn btn-outline-primary text-white border-white me-lg-2"
                            to="/login"
                            onClick={closeMenu}
                        >
                            Login
                        </Link>
                        <Link
                            className="btn btn-primary shadow-sm"
                            to="/signup"
                            onClick={closeMenu}
                        >
                            Sign Up
                        </Link>
                    </div>
                )}
            </div>
        </nav>
    );
}

export default Navbar;
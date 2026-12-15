import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import Navbar from "../Navbar";
import "bootstrap/dist/css/bootstrap.min.css";

function DeleteUser() {
    const { id } = useParams();
    const navigate = useNavigate();
    const redirectTimer = useRef(null);

    const [user, setUser] = useState(null);
    const [activeLoanCount, setActiveLoanCount] = useState(0);
    const [loading, setLoading] = useState(true);
    const [deleting, setDeleting] = useState(false);
    const [deleted, setDeleted] = useState(false);
    const [message, setMessage] = useState({ text: "", type: "" });

    const getStored = (key) =>
        (localStorage.getItem(key) || sessionStorage.getItem(key))?.trim() || "";

    const currentUsername = getStored("username");
    const roleString = getStored("role").toUpperCase();
    const isLibrarian =
        roleString.includes("LIBRARIAN") ||
        roleString.includes("ADMIN") ||
        currentUsername.toUpperCase() === "HMIR";

    useEffect(() => {
        return () => {
            if (redirectTimer.current) {
                clearTimeout(redirectTimer.current);
            }
        };
    }, []);

    useEffect(() => {
        const token = getStored("token");
        if (!token) {
            navigate("/login");
            return;
        }
        if (!isLibrarian) {
            navigate("/dashboard");
            return;
        }

        const baseUrl = process.env.REACT_APP_API_URL || "";
        const headers = { Authorization: `Bearer ${token}` };

        setLoading(true);
        setMessage({ text: "", type: "" });

        Promise.all([
            axios.get(`${baseUrl}/api/User/GetUserById/${id}`, { headers }),
            axios.get(`${baseUrl}/api/Borrow/GetAllLog`, { headers }).catch(() => ({ data: [] }))
        ])
            .then(([userRes, logsRes]) => {
                const userData = userRes.data;
                setUser(userData);

                const targetId = String(userData?.id ?? userData?.Id ?? id);
                const targetUsername = (userData?.username ?? userData?.Username ?? "")
                    .trim()
                    .toLowerCase();

                const logs = Array.isArray(logsRes.data) ? logsRes.data : [];
                const activeLoans = logs.filter((log) => {
                    const logUserId = log.userId ?? log.UserId ?? log.borrowerId ?? log.BorrowerId ?? null;
                    const logUsername = (
                        log.username ??
                        log.Username ??
                        log.borrowerUsername ??
                        log.BorrowerUsername ??
                        log.borrower ??
                        log.Borrower ??
                        ""
                    )
                        .toString()
                        .trim()
                        .toLowerCase();

                    const matchesUser =
                        (logUserId !== null && String(logUserId) === targetId) ||
                        (targetUsername && logUsername === targetUsername);

                    if (!matchesUser) return false;

                    const status = (log.status ?? log.Status ?? "").toString().trim().toLowerCase();
                    const returnDate =
                        log.returnDate ??
                        log.ReturnDate ??
                        log.returnedDate ??
                        log.ReturnedDate ??
                        null;

                    if (status === "returned") return false;
                    return status === "borrowed" || status === "overdue" || !returnDate;
                });

                setActiveLoanCount(activeLoans.length);
            })
            .catch((err) => {
                console.error("Error fetching user:", err);
                if (err.response?.status === 401) {
                    localStorage.clear();
                    sessionStorage.clear();
                    navigate("/login");
                    return;
                }
                const errorText = !err.response
                    ? "Network error: Unable to reach the server. Please check your connection."
                    : err.response?.status === 404
                        ? "User not found."
                        : err.response?.data?.message || "Failed to load user details.";
                setMessage({ text: errorText, type: "danger" });
            })
            .finally(() => setLoading(false));
    }, [id, isLibrarian, navigate]);

    const handleDelete = async () => {
        if (hasActiveLoans || isSelf || deleting || deleted) return;

        const token = getStored("token");
        if (!token) {
            navigate("/login");
            return;
        }

        const baseUrl = process.env.REACT_APP_API_URL || "";
        setDeleting(true);
        setMessage({ text: "", type: "" });

        try {
            await axios.delete(`${baseUrl}/api/User/DeleteUser/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            });

            setDeleted(true);
            setMessage({
                text: "User deleted successfully! Redirecting to Users...",
                type: "success"
            });

            redirectTimer.current = setTimeout(() => {
                navigate("/users");
            }, 1500);
        } catch (err) {
            console.error("Error deleting user:", err);
            if (err.response?.status === 401) {
                localStorage.clear();
                sessionStorage.clear();
                navigate("/login");
                return;
            }
            const errorText = !err.response
                ? "Network error: Unable to connect to the server. Please check your connection and try again."
                : err.response?.data?.message ||
                (typeof err.response?.data === "string" && err.response.data.trim()
                    ? err.response.data
                    : null) ||
                "Failed to delete user. They may still have active or linked borrowing records.";
            setMessage({ text: errorText, type: "danger" });
            setDeleting(false);
        }
    };

    const fullName = user?.fullName ?? user?.FullName ?? "";
    const username = user?.username ?? user?.Username ?? "";
    const role = user?.role ?? user?.Role ?? "";
    const isActive = user?.isActive ?? user?.IsActive ?? false;
    const isSelf = Boolean(
        currentUsername &&
        username &&
        username.toLowerCase() === currentUsername.toLowerCase()
    );
    const hasActiveLoans = activeLoanCount > 0;

    return (
        <div className="p-0 min-vh-100">
            <Navbar activePage="users" />

            <div className="container py-4 px-4">
                <div className="row justify-content-center">
                    <div className="col-12 col-md-8 col-lg-6">
                        <div className="d-flex justify-content-between align-items-center mb-4">
                            <div>
                                <h4 className="fw-bold text-white mb-1">Delete User</h4>
                                <p className="text-white-50 small mb-0">
                                    Permanently remove a user account from LibrarySys.
                                </p>
                            </div>
                            <Link
                                to="/users"
                                className="btn btn-outline-light btn-sm fw-semibold px-3"
                                style={{ borderRadius: "8px" }}
                            >
                                Back to Users
                            </Link>
                        </div>

                        <div
                            className="card border-0 shadow glass-panel p-4 p-md-5"
                            style={{ borderRadius: "16px" }}
                        >
                            {message.text && (
                                <div className={`alert alert-${message.type} mb-4`} role="alert">
                                    {message.text}
                                </div>
                            )}

                            {loading ? (
                                <p className="text-dark opacity-75 text-center my-4">
                                    Loading user details...
                                </p>
                            ) : user ? (
                                <>
                                    <p className="text-dark fs-6 mb-3">
                                        Are you sure you want to delete{" "}
                                        <strong>{fullName || username}</strong>{" "}
                                        <span className="text-muted">(@{username})</span>?
                                    </p>

                                    <div className="d-flex flex-wrap gap-2 mb-4">
                                        <span className="badge bg-primary px-3 py-2 rounded-pill">
                                            Role: {role}
                                        </span>
                                        <span
                                            className={`badge px-3 py-2 rounded-pill ${isActive ? "bg-success" : "bg-secondary"
                                                }`}
                                        >
                                            Status: {isActive ? "Active" : "Inactive"}
                                        </span>
                                    </div>

                                    {hasActiveLoans && (
                                        <div className="alert alert-warning small mb-4" role="alert">
                                            <strong>Deletion Blocked:</strong> This user currently has{" "}
                                            <strong>
                                                {activeLoanCount}{" "}
                                                {activeLoanCount === 1 ? "active loan" : "active loans"}
                                            </strong>
                                            . All books must be returned before this account can be deleted.
                                        </div>
                                    )}

                                    {isSelf && (
                                        <div className="alert alert-warning small mb-4" role="alert">
                                            You cannot delete the account you are currently logged in with.
                                        </div>
                                    )}

                                    <div
                                        className="d-flex justify-content-end gap-2 pt-3 border-top"
                                        style={{ borderColor: "rgba(30, 41, 59, 0.15)" }}
                                    >
                                        <Link
                                            to="/users"
                                            className="btn btn-outline-secondary fw-semibold px-4"
                                            style={{ borderRadius: "8px" }}
                                        >
                                            Cancel
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={handleDelete}
                                            className="btn btn-danger fw-semibold px-4 shadow-sm"
                                            style={{ borderRadius: "8px" }}
                                            disabled={deleting || deleted || isSelf || hasActiveLoans}
                                        >
                                            {deleting
                                                ? "Deleting..."
                                                : deleted
                                                    ? "Deleted"
                                                    : "Confirm Delete"}
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="text-center py-3">
                                    <Link
                                        to="/users"
                                        className="btn btn-secondary fw-semibold px-4"
                                        style={{ borderRadius: "8px" }}
                                    >
                                        Return to Users
                                    </Link>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default DeleteUser;
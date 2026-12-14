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
    const [loading, setLoading] = useState(true);
    const [deleting, setDeleting] = useState(false);
    const [deleted, setDeleted] = useState(false);
    const [message, setMessage] = useState({ text: "", type: "" });

    const getStored = (key) =>
        (localStorage.getItem(key) || sessionStorage.getItem(key))?.trim() || "";

    const currentUsername = getStored("username");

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

        setLoading(true);
        axios
            .get(`${process.env.REACT_APP_API_URL}/api/User/GetUserById/${id}`, {
                headers: { Authorization: `Bearer ${token}` }
            })
            .then((res) => {
                setUser(res.data);
            })
            .catch((err) => {
                console.error("Error fetching user:", err);
                const errorText =
                    err.response?.status === 404
                        ? "User not found."
                        : err.response?.data?.message || "Failed to load user details.";
                setMessage({ text: errorText, type: "danger" });
            })
            .finally(() => setLoading(false));
    }, [id, navigate]);

    const handleDelete = async () => {
        const token = getStored("token");
        if (!token) {
            navigate("/login");
            return;
        }

        setDeleting(true);
        setMessage({ text: "", type: "" });

        try {
            await axios.delete(
                `${process.env.REACT_APP_API_URL}/api/User/DeleteUser/${id}`,
                {
                    headers: { Authorization: `Bearer ${token}` }
                }
            );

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
            const errorText =
                err.response?.data?.message ||
                (typeof err.response?.data === "string" && err.response.data.trim()
                    ? err.response.data
                    : null) ||
                "Failed to delete user. They may still have linked borrowing records.";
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

                                    {isSelf && (
                                        <div className="alert alert-warning small mb-4">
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
                                            disabled={deleting || deleted || isSelf}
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
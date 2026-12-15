import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import Navbar from "../Navbar";
import "bootstrap/dist/css/bootstrap.min.css";

function AddUser() {
    const navigate = useNavigate();
    const redirectTimer = useRef(null);

    const [fullName, setFullName] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [role, setRole] = useState("Student");
    const [isActive, setIsActive] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState({ text: "", type: "" });

    const getToken = () =>
        (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim() || "";

    useEffect(() => {
        if (!getToken()) {
            navigate("/login");
        }
        return () => {
            if (redirectTimer.current) {
                clearTimeout(redirectTimer.current);
            }
        };
    }, [navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const token = getToken();
        if (!token) {
            navigate("/login");
            return;
        }

        const trimmedFullName = fullName.trim();
        const trimmedUsername = username.trim();

        if (!trimmedFullName || !trimmedUsername || !password) {
            setMessage({
                text: "Full Name, Username, and Initial Password are required.",
                type: "danger"
            });
            return;
        }

        setSaving(true);
        setMessage({ text: "", type: "" });

        try {
            await axios.post(
                `${process.env.REACT_APP_API_URL}/api/User/RegisterUser`,
                {
                    fullName: trimmedFullName,
                    username: trimmedUsername,
                    password,
                    role,
                    isActive
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json"
                    }
                }
            );

            setMessage({
                text: "User created successfully! Redirecting to Users...",
                type: "success"
            });

            redirectTimer.current = setTimeout(() => {
                navigate("/users");
            }, 1200);
        } catch (err) {
            console.error("Error adding user:", err);
            const errorText =
                err.response?.data?.message ||
                (typeof err.response?.data === "string" && err.response.data.trim()
                    ? err.response.data
                    : null) ||
                "Failed to add user.";
            setMessage({ text: errorText, type: "danger" });
            setSaving(false);
        }
    };

    return (
        <div className="p-0 min-vh-100">
            <Navbar activePage="users" />

            <div className="container py-4 px-3 px-md-4">
                <div className="row justify-content-center">
                    <div className="col-12 col-md-8 col-lg-6">
                        <div className="d-flex justify-content-between align-items-center mb-4">
                            <div>
                                <h4 className="fw-bold text-white mb-1">Add User</h4>
                                <p className="text-white-50 small mb-0">
                                    Create a new staff or student account.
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

                            <form onSubmit={handleSubmit}>
                                <div className="mb-3">
                                    <label className="form-label text-dark small fw-bold">
                                        FULL NAME
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control shadow-none"
                                        placeholder="e.g. Maria Santos"
                                        maxLength={50}
                                        value={fullName}
                                        onChange={(e) => setFullName(e.target.value)}
                                        required
                                    />
                                </div>

                                <div className="mb-3">
                                    <label className="form-label text-dark small fw-bold">
                                        USERNAME
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control shadow-none"
                                        placeholder="e.g. msantos"
                                        maxLength={20}
                                        value={username}
                                        onChange={(e) => setUsername(e.target.value)}
                                        required
                                    />
                                </div>

                                <div className="mb-3">
                                    <label className="form-label text-dark small fw-bold">
                                        INITIAL PASSWORD
                                    </label>
                                    <div className="input-group">
                                        <input
                                            type={showPassword ? "text" : "password"}
                                            className="form-control shadow-none border-end-0"
                                            placeholder="6–24 characters"
                                            minLength={6}
                                            maxLength={24}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            required
                                        />
                                        <button
                                            type="button"
                                            className="btn btn-outline-secondary bg-white border-start-0"
                                            onClick={() => setShowPassword((prev) => !prev)}
                                            aria-label={showPassword ? "Hide password" : "Show password"}
                                        >
                                            {showPassword ? "⚿" : "🔒︎"}
                                        </button>
                                    </div>
                                </div>

                                <div className="row g-3 mb-4">
                                    <div className="col-12 col-sm-6">
                                        <label className="form-label text-dark small fw-bold">
                                            ROLE
                                        </label>
                                        <select
                                            className="form-select shadow-none"
                                            value={role}
                                            onChange={(e) => setRole(e.target.value)}
                                        >
                                            <option value="Student">Student</option>
                                            <option value="Faculty">Faculty</option>
                                            <option value="Librarian">Librarian</option>
                                            <option value="Borrower">Borrower</option>
                                        </select>
                                    </div>

                                    <div className="col-12 col-sm-6">
                                        <label className="form-label text-dark small fw-bold">
                                            ACTIVE STATUS
                                        </label>
                                        <select
                                            className="form-select shadow-none"
                                            value={isActive ? "Active" : "Inactive"}
                                            onChange={(e) => setIsActive(e.target.value === "Active")}
                                        >
                                            <option value="Active">Active</option>
                                            <option value="Inactive">Inactive</option>
                                        </select>
                                    </div>
                                </div>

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
                                        type="submit"
                                        className="btn btn-success fw-semibold px-4 shadow-sm"
                                        style={{ borderRadius: "8px" }}
                                        disabled={saving}
                                    >
                                        {saving ? "Saving..." : "Save User"}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default AddUser;
import React, { useState, useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import Navbar from "../Navbar";
import "bootstrap/dist/css/bootstrap.min.css";

function UpdateUser() {
    const { id } = useParams();
    const navigate = useNavigate();

    const [fullName, setFullName] = useState("");
    const [username, setUsername] = useState("");
    const [role, setRole] = useState("Borrower");
    const [isActive, setIsActive] = useState(true);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState({ text: "", type: "" });

    const getToken = () =>
        (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim() || "";

    useEffect(() => {
        const token = getToken();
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
                const data = res.data || {};
                setFullName(data.fullName ?? data.FullName ?? "");
                setUsername(data.username ?? data.Username ?? "");
                setRole(data.role ?? data.Role ?? "Borrower");
                setIsActive(data.isActive ?? data.IsActive ?? true);
            })
            .catch((err) => {
                console.error("Error fetching user:", err);
                setMessage({ text: "Failed to load user details.", type: "danger" });
            })
            .finally(() => setLoading(false));
    }, [id, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        const token = getToken();
        if (!token) {
            navigate("/login");
            return;
        }

        setSaving(true);
        setMessage({ text: "", type: "" });

        const trimmedUsername = username.trim();
        const trimmedFullName = fullName.trim();
        const headers = {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json"
        };

        try {
            // 1. Update username, role, and active status
            await axios.put(
                `${process.env.REACT_APP_API_URL}/api/User/UpdateUser/${id}`,
                {
                    id: parseInt(id, 10),
                    fullName: trimmedFullName,
                    username: trimmedUsername,
                    role,
                    isActive
                },
                { headers }
            );

            // 2. Save Full Name using the live UpdateFullName endpoint
            await axios.put(
                `${process.env.REACT_APP_API_URL}/api/User/UpdateFullName`,
                {
                    username: trimmedUsername,
                    fullName: trimmedFullName
                },
                { headers }
            );

            navigate("/users");
        } catch (err) {
            console.error("Error updating user:", err);
            const errorText =
                err.response?.data?.message ||
                (typeof err.response?.data === "string" ? err.response.data : null) ||
                "Failed to update user.";
            setMessage({ text: errorText, type: "danger" });
        } finally {
            setSaving(false);
        }
    };

    const roleOptions = ["Borrower", "Librarian", "Faculty", "Student"];
    if (role && !roleOptions.includes(role)) {
        roleOptions.push(role);
    }

    return (
        <div className="p-0 min-vh-100">
            <Navbar activePage="users" />

            <div className="container py-4 px-4">
                <div className="row justify-content-center">
                    <div className="col-12 col-md-8 col-lg-6">
                        <div className="d-flex justify-content-between align-items-center mb-4">
                            <div>
                                <h4 className="fw-bold text-white mb-1">Update User</h4>
                                <p className="text-white-50 small mb-0">
                                    Edit account details, full name, role, and status.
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
                                <div
                                    className={`alert alert-${message.type} alert-dismissible fade show`}
                                    role="alert"
                                >
                                    {message.text}
                                    <button
                                        type="button"
                                        className="btn-close"
                                        onClick={() => setMessage({ text: "", type: "" })}
                                    ></button>
                                </div>
                            )}

                            {loading ? (
                                <p className="text-dark opacity-75 text-center my-4">
                                    Loading user details...
                                </p>
                            ) : (
                                <form onSubmit={handleSubmit}>
                                    <div className="mb-3">
                                        <label className="form-label text-dark small fw-bold">
                                            FULL NAME
                                        </label>
                                        <input
                                            type="text"
                                            className="form-control shadow-none"
                                            placeholder="Enter full name"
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
                                            maxLength={20}
                                            value={username}
                                            onChange={(e) => setUsername(e.target.value)}
                                            required
                                        />
                                    </div>

                                    <div className="mb-3">
                                        <label className="form-label text-dark small fw-bold">
                                            ROLE
                                        </label>
                                        <select
                                            className="form-select shadow-none"
                                            value={role}
                                            onChange={(e) => setRole(e.target.value)}
                                        >
                                            {roleOptions.map((opt) => (
                                                <option key={opt} value={opt}>
                                                    {opt}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="mb-4">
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
                                            className="btn btn-warning fw-semibold text-white px-4 shadow-sm"
                                            style={{ borderRadius: "8px" }}
                                            disabled={saving}
                                        >
                                            {saving ? "Updating..." : "Update User"}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default UpdateUser;
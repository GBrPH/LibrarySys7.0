import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import Navbar from "../Navbar";
import "bootstrap/dist/css/bootstrap.min.css";

function Settings() {
    const navigate = useNavigate();

    const [username, setUsername] = useState("");
    const [role, setRole] = useState("");
    const [fullName, setFullName] = useState("");
    const [savedFullName, setSavedFullName] = useState("");
    const [validationError, setValidationError] = useState("");
    const [statusMessage, setStatusMessage] = useState({ text: "", type: "" });
    const [saving, setSaving] = useState(false);

    const decodeJwtPayload = (token) => {
        try {
            const base64Url = token.split(".")[1];
            const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
            const jsonPayload = decodeURIComponent(
                atob(base64)
                    .split("")
                    .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
                    .join("")
            );
            return JSON.parse(jsonPayload);
        } catch {
            return {};
        }
    };

    useEffect(() => {
        const token = (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim();
        if (!token) {
            navigate("/login");
            return;
        }

        const claims = decodeJwtPayload(token);

        const storedUsername =
            (localStorage.getItem("username") || sessionStorage.getItem("username"))?.trim() ||
            claims.unique_name ||
            claims["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/name"] ||
            "";

        const storedRole =
            (localStorage.getItem("role") || sessionStorage.getItem("role"))?.trim() ||
            claims.role ||
            claims["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] ||
            "Borrower";

        const storedFullName =
            (localStorage.getItem("fullName") || sessionStorage.getItem("fullName"))?.trim() ||
            claims.fullName ||
            claims.FullName ||
            storedUsername;

        setUsername(storedUsername);
        setRole(storedRole);
        setFullName(storedFullName);
        setSavedFullName(storedFullName);
    }, [navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setValidationError("");
        setStatusMessage({ text: "", type: "" });

        const trimmedFullName = fullName.trim();
        if (!trimmedFullName) {
            setValidationError("Full name is required and cannot be empty.");
            return;
        }

        const token = (localStorage.getItem("token") || sessionStorage.getItem("token"))?.trim();
        if (!token || !username) {
            navigate("/login");
            return;
        }

        setSaving(true);
        try {
            const baseUrl = process.env.REACT_APP_API_URL || "";
            const res = await axios.put(
                `${baseUrl}/api/User/UpdateFullName`,
                {
                    username: username,
                    fullName: trimmedFullName
                },
                {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "Content-Type": "application/json"
                    }
                }
            );

            const updatedName =
                (res.data?.fullName || res.data?.FullName || trimmedFullName).trim();

            const activeStorage = localStorage.getItem("token") ? localStorage : sessionStorage;
            activeStorage.setItem("fullName", updatedName);
            if (localStorage.getItem("fullName") !== null) {
                localStorage.setItem("fullName", updatedName);
            }
            if (sessionStorage.getItem("fullName") !== null) {
                sessionStorage.setItem("fullName", updatedName);
            }

            setFullName(updatedName);
            setSavedFullName(updatedName);
            setStatusMessage({
                text: "Your full name has been updated successfully.",
                type: "success"
            });

            window.dispatchEvent(new Event("profileUpdated"));
        } catch (err) {
            const errText =
                err.response?.data?.message ||
                (typeof err.response?.data === "string" ? err.response.data : null) ||
                "Failed to update your full name.";
            setStatusMessage({ text: errText, type: "danger" });
        } finally {
            setSaving(false);
        }
    };

    const displayInitial = (savedFullName || username || "U").charAt(0).toUpperCase();

    return (
        <div className="p-0 min-vh-100">
            <Navbar activePage="settings" />

            <div className="container py-4 px-4">
                <div className="row justify-content-center">
                    <div className="col-12 col-md-8 col-lg-6">
                        <div className="mb-4">
                            <h4 className="fw-bold text-white mb-1">Account Settings</h4>
                            <p className="text-white-50 small mb-0">
                                View your account details and update your display name.
                            </p>
                        </div>

                        {/* Read-Only Profile Summary Card */}
                        <div
                            className="card border-0 shadow glass-panel p-4 mb-4"
                            style={{ borderRadius: "16px" }}
                        >
                            <div className="d-flex align-items-center gap-3">
                                <div
                                    className="bg-primary text-white fw-bold rounded-circle d-flex align-items-center justify-content-center flex-shrink-0 shadow-sm"
                                    style={{ width: "56px", height: "56px", fontSize: "1.4rem" }}
                                >
                                    {displayInitial}
                                </div>
                                <div className="overflow-hidden">
                                    <h5 className="fw-bold text-dark mb-1 text-truncate">
                                        {savedFullName || username}
                                    </h5>
                                    <div className="d-flex align-items-center gap-2 flex-wrap">
                                        <span className="text-dark opacity-75 small fw-semibold">
                                            @{username}
                                        </span>
                                        <span className="badge bg-primary">{role}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Editable Full Name Card */}
                        <div
                            className="card border-0 shadow glass-panel p-4 p-md-5"
                            style={{ borderRadius: "16px" }}
                        >
                            <h6 className="fw-bold text-dark mb-3">Profile Information</h6>

                            {statusMessage.text && (
                                <div
                                    className={`alert alert-${statusMessage.type} alert-dismissible fade show`}
                                    role="alert"
                                >
                                    {statusMessage.text}
                                    <button
                                        type="button"
                                        className="btn-close"
                                        onClick={() => setStatusMessage({ text: "", type: "" })}
                                    ></button>
                                </div>
                            )}

                            <form onSubmit={handleSubmit} noValidate>
                                <div className="mb-3">
                                    <label className="form-label text-dark small fw-bold">
                                        USERNAME
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control shadow-none bg-light text-muted"
                                        value={username}
                                        readOnly
                                        disabled
                                    />
                                </div>

                                <div className="mb-3">
                                    <label className="form-label text-dark small fw-bold">
                                        ROLE
                                    </label>
                                    <input
                                        type="text"
                                        className="form-control shadow-none bg-light text-muted"
                                        value={role}
                                        readOnly
                                        disabled
                                    />
                                </div>

                                <div className="mb-4">
                                    <label
                                        htmlFor="settingsFullName"
                                        className="form-label text-dark small fw-bold"
                                    >
                                        FULL NAME
                                    </label>
                                    <input
                                        id="settingsFullName"
                                        type="text"
                                        className={`form-control shadow-none ${validationError ? "is-invalid" : ""
                                            }`}
                                        placeholder="Enter your full name"
                                        maxLength={50}
                                        value={fullName}
                                        onChange={(e) => {
                                            setFullName(e.target.value);
                                            if (validationError) setValidationError("");
                                        }}
                                    />
                                    {validationError && (
                                        <div className="invalid-feedback fw-semibold">
                                            {validationError}
                                        </div>
                                    )}
                                </div>

                                <div
                                    className="d-flex justify-content-end pt-3 border-top"
                                    style={{ borderColor: "rgba(30, 41, 59, 0.15)" }}
                                >
                                    <button
                                        type="submit"
                                        className="btn btn-primary fw-semibold px-4 shadow-sm"
                                        style={{ borderRadius: "8px" }}
                                        disabled={saving}
                                    >
                                        {saving ? "Saving..." : "Save Changes"}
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

export default Settings;
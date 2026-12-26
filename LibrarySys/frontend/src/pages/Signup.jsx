import React, { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";

function SignUp() {
    const [fullName, setFullName] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [message, setMessage] = useState("");
    const [isSuccess, setIsSuccess] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const navigate = useNavigate();

    const handleSignUp = async (e) => {
        e.preventDefault();
        setMessage("");
        setIsLoading(true);

        try {
            const baseUrl = process.env.REACT_APP_API_URL || "";
            await axios.post(
                `${baseUrl}/api/User/Register`,
                {
                    id: 0,
                    username: username,
                    password: password,
                    fullName: fullName,
                    role: "Borrower",
                    isActive: true,
                    isLoggedIn: false,
                }
            );
            setIsSuccess(true);
            setMessage("Account created! Redirecting to login...");
            setTimeout(() => navigate("/login"), 1500);
        } catch (err) {
            console.error("Sign up failed:", err);
            setIsSuccess(false);

            const data = err.response?.data;
            if (err.response?.status === 400) {
                if (typeof data === "string") {
                    setMessage(data);
                } else if (data?.errors) {
                    const firstError = Object.values(data.errors).flat()[0];
                    setMessage(firstError || "Invalid registration details.");
                } else {
                    setMessage(data?.message || data?.title || "Invalid registration details.");
                }
            } else {
                setMessage("Failed to register. Please try again.");
            }
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <main
            id="main-content"
            className="d-flex align-items-center justify-content-center min-vh-100 px-3 py-4"
        >
            <div
                className="card shadow-lg p-4 p-sm-5 border-0 glass-panel w-100"
                style={{ maxWidth: "420px", borderRadius: "16px" }}
            >
                <h1 className="h3 text-center mb-4 fw-bold text-dark">Sign Up</h1>

                <form onSubmit={handleSignUp} className="text-start">
                    <div className="mb-3">
                        <label
                            htmlFor="signupFullName"
                            className="form-label text-dark fw-semibold small mb-1"
                        >
                            Name (What should we call you?)
                        </label>
                        <input
                            id="signupFullName"
                            name="fullName"
                            type="text"
                            autoComplete="name"
                            className="form-control py-2"
                            value={fullName}
                            maxLength={50}
                            onChange={(e) => setFullName(e.target.value)}
                            required
                        />
                    </div>

                    <div className="mb-3">
                        <label
                            htmlFor="signupUsername"
                            className="form-label text-dark fw-semibold small mb-1"
                        >
                            Username
                        </label>
                        <input
                            id="signupUsername"
                            name="username"
                            type="text"
                            autoComplete="username"
                            className="form-control py-2"
                            value={username}
                            maxLength={20}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                        />
                    </div>

                    <div className="mb-4">
                        <label
                            htmlFor="signupPassword"
                            className="form-label text-dark fw-semibold small mb-1"
                        >
                            Password
                        </label>
                        <div className="input-group">
                            <input
                                id="signupPassword"
                                name="password"
                                type={showPassword ? "text" : "password"}
                                autoComplete="new-password"
                                className="form-control py-2 border-end-0"
                                value={password}
                                minLength={6}
                                maxLength={24}
                                onChange={(e) => setPassword(e.target.value)}
                                required
                            />
                            <button
                                type="button"
                                className="btn btn-outline-secondary bg-white border-start-0 px-3"
                                onClick={() => setShowPassword(!showPassword)}
                                aria-label={showPassword ? "Hide password" : "Show password"}
                                aria-pressed={showPassword}
                            >
                                <span aria-hidden="true">
                                    {showPassword ? "⚿" : "🔒︎"}
                                </span>
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary w-100 py-2 fw-semibold shadow-sm"
                        disabled={isLoading}
                    >
                        {isLoading ? (
                            <>
                                <span
                                    className="spinner-border spinner-border-sm me-2"
                                    role="status"
                                    aria-hidden="true"
                                ></span>
                                <span>Registering...</span>
                            </>
                        ) : (
                            "Register"
                        )}
                    </button>
                </form>

                {message && (
                    <p
                        role={isSuccess ? "status" : "alert"}
                        className={`mt-3 text-center mb-0 small fw-semibold ${isSuccess ? "text-success" : "text-danger"
                            }`}
                    >
                        {message}
                    </p>
                )}

                <div className="text-center mt-4">
                    <span className="text-dark opacity-75 small">Already have an account? </span>
                    <Link to="/login" className="text-decoration-none fw-semibold text-primary small">
                        Login
                    </Link>
                </div>
            </div>
        </main>
    );
}

export default SignUp;
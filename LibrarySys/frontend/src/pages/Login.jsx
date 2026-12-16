import React, { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import "bootstrap/dist/css/bootstrap.min.css";

function Login() {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [message, setMessage] = useState({ text: "", type: "" });
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        setMessage({ text: "", type: "" });
        setIsLoading(true);

        const trimmedUsername = username.trim();

        try {
            const res = await axios.post(
                `${process.env.REACT_APP_API_URL}/api/Auth/Login`,
                { username: trimmedUsername, password, rememberMe }
            );

            const token =
                res.data?.token ||
                res.data?.Token ||
                res.data?.accessToken ||
                (typeof res.data === "string" ? res.data : null);

            if (!token) {
                setMessage({
                    text: "Login failed: Backend response did not contain a token.",
                    type: "danger"
                });
                setIsLoading(false);
                return;
            }

            const storage = rememberMe ? localStorage : sessionStorage;
            (rememberMe ? sessionStorage : localStorage).clear();

            storage.setItem("token", token);
            storage.setItem("username", trimmedUsername);

            try {
                const base64Url = token.split(".")[1];
                const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
                const jsonPayload = decodeURIComponent(
                    atob(base64)
                        .split("")
                        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
                        .join("")
                );

                const decodedToken = JSON.parse(jsonPayload);
                const userRole =
                    decodedToken["http://schemas.microsoft.com/ws/2008/06/identity/claims/role"] ||
                    decodedToken.role ||
                    decodedToken.Role ||
                    "Borrower";
                storage.setItem("role", userRole);
            } catch (decodeError) {
                storage.setItem("role", "Borrower");
            }

            setMessage({ text: "Login successful!", type: "success" });
            navigate("/dashboard");
        } catch (err) {
            const errorMsg =
                err.response?.data?.message ||
                err.response?.data ||
                "Login failed. Check your credentials.";
            setMessage({
                text: typeof errorMsg === "string" ? errorMsg : "Login failed. Check your credentials.",
                type: "danger"
            });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <main
            id="main-content"
            className="container d-flex align-items-center justify-content-center min-vh-100 py-4"
        >
            <div className="row justify-content-center w-100">
                <div className="col-12 col-sm-10 col-md-6 col-lg-4">
                    <div className="card shadow-lg p-4 border-0 glass-panel">
                        <h1 className="h2 text-center mb-4 fw-bold text-dark">Login</h1>

                        <form onSubmit={handleLogin}>
                            <div className="mb-3">
                                <label
                                    htmlFor="loginUsername"
                                    className="form-label text-dark fw-semibold small"
                                >
                                    Username
                                </label>
                                <input
                                    id="loginUsername"
                                    name="username"
                                    type="text"
                                    autoComplete="username"
                                    className="form-control form-control-lg fs-6"
                                    value={username}
                                    maxLength={20}
                                    onChange={(e) => setUsername(e.target.value)}
                                    required
                                />
                            </div>

                            <div className="mb-2">
                                <label
                                    htmlFor="loginPassword"
                                    className="form-label text-dark fw-semibold small"
                                >
                                    Password
                                </label>
                                <div className="input-group">
                                    <input
                                        id="loginPassword"
                                        name="password"
                                        type={showPassword ? "text" : "password"}
                                        autoComplete="current-password"
                                        className="form-control form-control-lg fs-6 border-end-0"
                                        value={password}
                                        maxLength={50}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                    />
                                    <button
                                        type="button"
                                        className="btn btn-outline-secondary bg-white border-start-0"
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

                            <div className="form-check mb-4 mt-2">
                                <input
                                    className="form-check-input"
                                    type="checkbox"
                                    id="rememberMe"
                                    checked={rememberMe}
                                    onChange={(e) => setRememberMe(e.target.checked)}
                                />
                                <label className="form-check-label text-dark small" htmlFor="rememberMe">
                                    Remember Me
                                </label>
                            </div>

                            <button
                                type="submit"
                                className="btn btn-primary w-100 btn-lg fs-6 shadow-sm"
                                disabled={isLoading}
                            >
                                {isLoading ? (
                                    <>
                                        <span
                                            className="spinner-border spinner-border-sm me-2"
                                            role="status"
                                            aria-hidden="true"
                                        ></span>
                                        <span>Logging in...</span>
                                    </>
                                ) : (
                                    "Login"
                                )}
                            </button>
                        </form>

                        {message.text && (
                            <p
                                role={message.type === "danger" ? "alert" : "status"}
                                className={`mt-3 text-center mb-0 fw-semibold ${message.type === "danger" ? "text-danger" : "text-success"
                                    }`}
                            >
                                {message.text}
                            </p>
                        )}

                        <div className="text-center mt-4">
                            <span className="text-dark opacity-75 small">Don’t have an account? </span>
                            <Link to="/signup" className="text-decoration-none fw-semibold text-primary">
                                Sign Up
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </main>
    );
}

export default Login;
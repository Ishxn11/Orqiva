import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import PasswordInput from "../components/PasswordInput";
import { loginUser, saveToken } from "../services/authService";

function LoginPage({ onAuthSuccess, onSwitchToRegister }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [shaking, setShaking] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!shaking) return;
        const timer = setTimeout(() => setShaking(false), 350);
        return () => clearTimeout(timer);
    }, [shaking]);

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setShaking(false);
        setSubmitting(true);

        try {
            const data = await loginUser({ email, password });
            saveToken(data.token);
            onAuthSuccess(data.user, { isNewUser: false });
        } catch (err) {
            setError(err.message);
            setShaking(true);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <AuthShell>
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">
                    Sign in to Orq<span className="text-blue-600 dark:text-blue-400">iva</span>
                </h1>

                <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                    Enter your credentials to access your workspace.
                </p>
            </div>

            {error && (
                <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-600 dark:text-red-400">
                    {error}
                </div>
            )}

            <form
                onSubmit={handleSubmit}
                className={`mt-6 space-y-4 ${shaking ? "animate-shake" : ""}`}
            >
                <div>
                    <label htmlFor="login-email" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        Email
                    </label>
                    <input
                        id="login-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@yourdomain.com"
                        className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-400 transition focus:border-zinc-900 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder-zinc-500 dark:focus:border-zinc-500"
                    />
                </div>

                <div>
                    <div className="flex items-center justify-between">
                        <label htmlFor="login-password" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                            Password
                        </label>
                        <Link
                            to="/forgot-password"
                            className="text-xs font-medium text-blue-600 transition hover:text-blue-500 dark:text-blue-400 dark:hover:text-blue-300"
                        >
                            Forgot password?
                        </Link>
                    </div>
                    <div className="mt-1.5">
                        <PasswordInput
                            id="login-password"
                            required
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => {
                                setPassword(e.target.value);
                                if (error) setError("");
                            }}
                            placeholder="••••••••"
                            className={error ? "border-red-500/60 focus:border-red-500 dark:border-red-500/60 dark:focus:border-red-500" : ""}
                        />
                    </div>
                </div>

                <button
                    type="submit"
                    disabled={submitting}
                    className="w-full cursor-pointer rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                    {submitting ? "Signing in..." : "Sign In"}
                </button>
            </form>

            <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                Don't have an account?{" "}
                <button
                    type="button"
                    onClick={onSwitchToRegister}
                    className="cursor-pointer font-semibold text-zinc-950 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                >
                    Create one
                </button>
            </p>

            <p className="mt-4 text-center text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                By signing in, you agree to our{" "}
                <Link
                    to="/terms"
                    className="font-semibold text-zinc-900 transition hover:text-blue-600 dark:text-zinc-100 dark:hover:text-blue-400"
                >
                    Terms of Service
                </Link>{" "}
                and{" "}
                <Link
                    to="/privacy"
                    className="font-semibold text-zinc-900 transition hover:text-blue-600 dark:text-zinc-100 dark:hover:text-blue-400"
                >
                    Privacy Policy
                </Link>.
            </p>
        </AuthShell>
    );
}

export default LoginPage;

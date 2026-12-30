import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import AuthShell from "../components/AuthShell";
import PasswordInput from "../components/PasswordInput";
import {
    confirmPasswordReset,
    requestPasswordReset
} from "../services/authService";

const INPUT_CLASS =
    "mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-400 transition focus:border-zinc-900 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder-zinc-500 dark:focus:border-zinc-500";

export function ForgotPasswordPage() {
    const [email, setEmail] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [sentMessage, setSentMessage] = useState("");
    const [error, setError] = useState("");

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setSubmitting(true);

        try {
            const data = await requestPasswordReset(email.trim());
            setSentMessage(
                data.message ||
                    "If an account exists for that email, a password reset link has been sent."
            );
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <AuthShell>
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-white">
                    Reset your password
                </h1>
                <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                    Enter your account email and we'll send a 15-minute reset link.
                </p>
            </div>

            {error && (
                <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-600 dark:text-red-400">
                    {error}
                </div>
            )}

            {sentMessage ? (
                <div className="orq-success-pop mt-6 space-y-5">
                    <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300">
                        <Mail className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                        <div>
                            <p className="font-semibold">Check your inbox</p>
                            <p className="mt-1 text-xs leading-relaxed opacity-90">
                                {sentMessage}
                            </p>
                        </div>
                    </div>

                    <Link
                        to="/login"
                        className="orq-press inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to Sign In
                    </Link>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <div>
                        <label
                            htmlFor="forgot-email"
                            className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
                        >
                            Email
                        </label>
                        <input
                            id="forgot-email"
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@yourdomain.com"
                            className={INPUT_CLASS}
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="orq-press w-full cursor-pointer rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting ? "Sending link..." : "Send Reset Link"}
                    </button>
                </form>
            )}

            <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                Remembered your password?{" "}
                <Link
                    to="/login"
                    className="font-semibold text-zinc-950 hover:text-blue-600 dark:text-white dark:hover:text-blue-400"
                >
                    Sign in
                </Link>
            </p>
        </AuthShell>
    );
}

export function ResetPasswordPage() {
    const [searchParams] = useSearchParams();
    const token = (searchParams.get("token") || "").trim();

    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [doneMessage, setDoneMessage] = useState("");
    const [error, setError] = useState("");
    const [shaking, setShaking] = useState(false);

    useEffect(() => {
        if (!shaking) return;
        const timer = setTimeout(() => setShaking(false), 350);
        return () => clearTimeout(timer);
    }, [shaking]);

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");
        setShaking(false);

        if (newPassword.length < 8) {
            setError("Password must be at least 8 characters long.");
            setShaking(true);
            return;
        }
        if (newPassword !== confirmPassword) {
            setError("Passwords do not match.");
            setShaking(true);
            return;
        }

        setSubmitting(true);
        try {
            const data = await confirmPasswordReset({ token, newPassword });
            setDoneMessage(
                data.message ||
                    "Password reset successfully. You can now sign in with your new password."
            );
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
                    Choose a new password
                </h1>
                <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                    Use at least 8 characters. All existing sessions will be signed out.
                </p>
            </div>

            {!token && !doneMessage ? (
                <div className="mt-6 space-y-4">
                    <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-sm text-red-600 dark:text-red-400">
                        This reset link is missing a valid token. Please request a new one.
                    </div>
                    <Link
                        to="/forgot-password"
                        className="orq-press inline-flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                    >
                        Request New Reset Link
                    </Link>
                </div>
            ) : doneMessage ? (
                <div className="orq-success-pop mt-6 space-y-5">
                    <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                        <div>
                            <p className="font-semibold">Password updated</p>
                            <p className="mt-1 text-xs leading-relaxed opacity-90">
                                {doneMessage}
                            </p>
                        </div>
                    </div>

                    <Link
                        to="/login"
                        className="orq-press inline-flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                    >
                        Sign In to Orqiva
                    </Link>
                </div>
            ) : (
                <>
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
                            <label
                                htmlFor="reset-password"
                                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
                            >
                                New Password
                            </label>
                            <div className="mt-1.5">
                                <PasswordInput
                                    id="reset-password"
                                    required
                                    autoComplete="new-password"
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    placeholder="At least 8 characters"
                                />
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="reset-confirm"
                                className="block text-sm font-medium text-zinc-700 dark:text-zinc-300"
                            >
                                Confirm New Password
                            </label>
                            <div className="mt-1.5">
                                <PasswordInput
                                    id="reset-confirm"
                                    required
                                    autoComplete="new-password"
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    placeholder="Re-enter your new password"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="orq-press w-full cursor-pointer rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {submitting ? "Updating password..." : "Reset Password"}
                        </button>
                    </form>
                </>
            )}
        </AuthShell>
    );
}

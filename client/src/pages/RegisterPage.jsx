import { useState } from "react";
import { Link } from "react-router-dom";
import AuthShell from "../components/AuthShell";
import PasswordInput from "../components/PasswordInput";
import { registerUser, saveToken } from "../services/authService";

function RegisterPage({ onAuthSuccess, onSwitchToLogin }) {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(e) {
        e.preventDefault();
        if (!acceptedTerms) {
            setError("Please accept the Terms of Service and Privacy Policy.");
            return;
        }
        setError("");
        setSubmitting(true);

        try {
            const data = await registerUser({ name, email, password });
            saveToken(data.token);
            onAuthSuccess(data.user, { isNewUser: true });

        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <AuthShell>
            <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                    Create an account
                </h1>
                <p className="mt-1.5 text-sm text-zinc-500 dark:text-zinc-400">
                    Start building and monitoring automated workflows.
                </p>
            </div>

            {error && (
                <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-600 dark:text-red-400">
                    {error}
                </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                    <label htmlFor="reg-name" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        Full Name
                    </label>
                    <input
                        id="reg-name"
                        type="text"
                        required
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ishan Tele"
                        className="mt-1.5 w-full rounded-lg border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-950 placeholder-zinc-400 transition focus:border-zinc-900 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-50 dark:placeholder-zinc-500 dark:focus:border-zinc-500"
                    />
                </div>

                <div>
                    <label htmlFor="reg-email" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        Email
                    </label>
                    <input
                        id="reg-email"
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
                    <label htmlFor="reg-password" className="block text-sm font-medium text-zinc-700 dark:text-zinc-300">
                        Password
                    </label>
                    <div className="mt-1.5">
                        <PasswordInput
                            id="reg-password"
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Minimum 8 characters"
                        />
                    </div>
                </div>

                <label className="flex cursor-pointer items-start gap-2.5 text-xs text-zinc-600 dark:text-zinc-400">
                    <input
                        type="checkbox"
                        checked={acceptedTerms}
                        onChange={(e) => setAcceptedTerms(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-zinc-300 accent-zinc-900 dark:border-zinc-700 dark:accent-white"
                    />
                    <span>
                        I am at least 18 years old and agree to the{" "}
                        <Link to="/terms" className="font-medium text-zinc-950 underline dark:text-white">
                            Terms of Service
                        </Link>{" "}
                        and{" "}
                        <Link to="/privacy" className="font-medium text-zinc-950 underline dark:text-white">
                            Privacy Policy
                        </Link>.
                    </span>
                </label>

                <button
                    type="submit"
                    disabled={submitting}
                    className="w-full cursor-pointer rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
                >
                    {submitting ? "Creating account..." : "Create Account"}
                </button>
            </form>

            <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                Already have an account?{" "}
                <button
                    type="button"
                    onClick={onSwitchToLogin}
                    className="cursor-pointer font-medium text-zinc-950 underline-offset-4 hover:underline dark:text-white"
                >
                    Sign in
                </button>
            </p>
        </AuthShell>
    );
}

export default RegisterPage;

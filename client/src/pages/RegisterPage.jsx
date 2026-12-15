import { useState } from "react";
import { Link } from "react-router-dom";
import { registerUser, saveToken } from "../services/authService";
import PasswordInput from "../components/PasswordInput";

function RegisterPage({ onAuthSuccess, onSwitchToLogin }) {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    async function handleSubmit(e) {
        e.preventDefault();
        setError("");

        if (!acceptedTerms) {
            setError(
                "Please confirm your age and accept the Terms of Service and Privacy Policy."
            );
            return;
        }

        setSubmitting(true);

        try {
            const data = await registerUser({ name, email, password });
            saveToken(data.token);
            onAuthSuccess(data.user);
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 text-white">
            <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-8">
                <h1 className="text-2xl font-bold tracking-tight">
                    Orq<span className="text-blue-400">iva</span>
                </h1>
                <p className="mt-2 text-sm text-zinc-400">
                    Create your account to start automating workflows.
                </p>

                {error && (
                    <div className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    <div>
                        <label className="block text-sm text-zinc-300">
                            Full Name
                        </label>
                        <input
                            type="text"
                            required
                            minLength={2}
                            maxLength={100}
                            autoComplete="name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Aarav Sharma"
                            className="mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm text-zinc-300">
                            Email
                        </label>
                        <input
                            type="email"
                            required
                            maxLength={150}
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="you@orqiva.dev"
                            className="mt-1.5 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm text-zinc-300">
                            Password
                        </label>
                        <div className="mt-1.5">
                            <PasswordInput
                                required
                                minLength={8}
                                maxLength={72}
                                autoComplete="new-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="At least 8 characters"
                                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-blue-500 focus:outline-none"
                            />
                        </div>
                    </div>

                    <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-xs text-zinc-400">
                        <input
                            type="checkbox"
                            required
                            checked={acceptedTerms}
                            onChange={(e) => setAcceptedTerms(e.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded border-zinc-700 bg-zinc-950 text-blue-600 focus:ring-blue-500"
                        />
                        <span>
                            I confirm I am at least 18 years old (or the legal age of consent in my jurisdiction) and agree to Orqiva's{" "}
                            <Link
                                to="/terms"
                                className="text-blue-400 hover:underline"
                            >
                                Terms of Service
                            </Link>{" "}
                            and{" "}
                            <Link
                                to="/privacy"
                                className="text-blue-400 hover:underline"
                            >
                                Privacy Policy
                            </Link>
                            .
                        </span>
                    </label>

                    <button
                        type="submit"
                        disabled={submitting || !acceptedTerms}
                        className="w-full cursor-pointer rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting ? "Creating account..." : "Create Account"}
                    </button>
                </form>

                <p className="mt-6 text-center text-sm text-zinc-400">
                    Already have an account?{" "}
                    <button
                        type="button"
                        onClick={onSwitchToLogin}
                        className="cursor-pointer font-medium text-blue-400 hover:underline"
                    >
                        Sign in
                    </button>
                </p>
            </div>
        </div>
    );
}

export default RegisterPage;
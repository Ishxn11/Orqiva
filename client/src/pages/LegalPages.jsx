import { Link } from "react-router-dom";
import { ArrowLeft, FileText, Shield } from "lucide-react";

function LegalLayout({ icon: Icon, title, updatedAt, children }) {
    return (
        <div className="min-h-screen bg-zinc-950 px-4 py-10 text-zinc-200">
            <div className="mx-auto max-w-3xl rounded-2xl border border-zinc-800 bg-zinc-900 p-8">
                <Link
                    to="/"
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 hover:underline"
                >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back to Orqiva
                </Link>

                <div className="mt-5 flex items-center gap-3">
                    <div className="rounded-xl bg-blue-500/15 p-2.5 text-blue-400">
                        <Icon className="h-5 w-5" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-white">{title}</h1>
                        <p className="text-xs text-zinc-500">
                            Last updated: {updatedAt}
                        </p>
                    </div>
                </div>

                <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-300">
                    {children}
                </div>
            </div>
        </div>
    );
}

export function TermsOfServicePage() {
    return (
        <LegalLayout
            icon={FileText}
            title="Terms of Service"
            updatedAt="December 2026"
        >
            <section>
                <h2 className="text-base font-semibold text-white">
                    1. Eligibility & Account Responsibility
                </h2>
                <p className="mt-2">
                    You must be at least 18 years old (or the age of legal majority in your jurisdiction) to create an Orqiva account. You are responsible for maintaining the confidentiality of your login credentials, workspace API keys, and all activity occurring under your account.
                </p>
            </section>

            <section>
                <h2 className="text-base font-semibold text-white">
                    2. Acceptable Use
                </h2>
                <p className="mt-2">
                    You agree not to use Orqiva workflows to send unsolicited spam, conduct unauthorized security scanning, target internal/private network infrastructure, infringe third-party intellectual property, or violate any applicable laws. We reserve the right to suspend accounts engaging in abusive or unlawful automation.
                </p>
            </section>

            <section>
                <h2 className="text-base font-semibold text-white">
                    3. Third-Party Integrations & AI Services
                </h2>
                <p className="mt-2">
                    Orqiva connects to third-party services (such as SMTP servers, Slack, Discord, Google Gemini, OpenAI, and external HTTP endpoints) using credentials you provide. Your use of those services is governed by their respective terms and privacy policies. You are solely responsible for reviewing AI-generated outputs before acting on them.
                </p>
            </section>

            <section>
                <h2 className="text-base font-semibold text-white">
                    4. Service Availability & Liability
                </h2>
                <p className="mt-2">
                    Orqiva is provided on an “as is” and “as available” basis without warranties of any kind. To the maximum extent permitted by law, Orqiva is not liable for indirect, incidental, or consequential damages resulting from workflow execution delays, third-party API outages, or misconfigured automations.
                </p>
            </section>

            <section>
                <h2 className="text-base font-semibold text-white">
                    5. Termination & Contact
                </h2>
                <p className="mt-2">
                    You may delete your workspaces and stop using Orqiva at any time. For questions regarding these Terms, contact{" "}
                    <span className="font-mono text-zinc-100">legal@orqiva.dev</span>.
                </p>
            </section>
        </LegalLayout>
    );
}

export function PrivacyPolicyPage() {
    return (
        <LegalLayout
            icon={Shield}
            title="Privacy Policy"
            updatedAt="December 2026"
        >
            <section>
                <h2 className="text-base font-semibold text-white">
                    1. Information We Collect
                </h2>
                <p className="mt-2">
                    We collect only the data required to operate Orqiva: your name, email address, securely hashed password, workspace memberships, workflow definitions, execution logs, encrypted integration credentials, and security audit logs (including IP address and browser user-agent for authentication and workspace security events).
                </p>
            </section>

            <section>
                <h2 className="text-base font-semibold text-white">
                    2. Security & Encryption
                </h2>
                <p className="mt-2">
                    Passwords are hashed using bcrypt. Workspace integration secrets (API keys, webhook URLs, SMTP passwords) are encrypted at rest with AES-256-GCM. Authentication sessions use short-lived access tokens paired with HttpOnly rotating refresh cookies.
                </p>
            </section>

            <section>
                <h2 className="text-base font-semibold text-white">
                    3. No Third-Party Trackers or Session Replay
                </h2>
                <p className="mt-2">
                    Orqiva does not run third-party advertising trackers, behavioral session replay scripts, or external font CDNs that share your IP address with third parties.
                </p>
            </section>

            <section>
                <h2 className="text-base font-semibold text-white">
                    4. Data Sharing & Third-Party Actions
                </h2>
                <p className="mt-2">
                    We do not sell your personal data. Data is transmitted to third-party services (such as Slack, Discord, SMTP, Gemini, OpenAI, or HTTP endpoints) strictly when your configured workflows execute those actions.
                </p>
            </section>

            <section>
                <h2 className="text-base font-semibold text-white">
                    5. Data Retention, Deletion & Your Rights
                </h2>
                <p className="mt-2">
                    Deleting a workspace permanently removes its workflows, runs, execution logs, and encrypted integrations. You may request access to, correction of, or deletion of your personal account data at any time by contacting{" "}
                    <span className="font-mono text-zinc-100">privacy@orqiva.dev</span>.
                </p>
            </section>
        </LegalLayout>
    );
}
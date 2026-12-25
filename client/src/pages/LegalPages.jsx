import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, FileText, Shield } from "lucide-react";
import OrqivaLogo from "../components/OrqivaLogo";
import ThemeToggle from "../components/ThemeToggle";

const LAST_UPDATED = "December 25, 2026";
const CONTACT_EMAIL = "legal@orqiva.dev";

function LegalLayout({ activeTab, title, subtitle, summary, sections }) {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-[#FAF9F6] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
            {/* Sticky Top Bar */}
            <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-[#FAF9F6]/90 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/90">
                <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <Link
                            to="/"
                            className="flex items-center gap-2 focus:outline-none"
                            aria-label="Orqiva Home"
                        >
                            <OrqivaLogo size={24} />
                            <span className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-white">
                                Orqiva
                            </span>
                        </Link>

                        <span className="text-zinc-300 dark:text-zinc-700">/</span>

                        <nav className="flex items-center gap-1" aria-label="Legal documents">
                            <Link
                                to="/terms"
                                className={`orq-press rounded-md px-2.5 py-1 text-xs font-medium ${
                                    activeTab === "terms"
                                        ? "bg-zinc-900 text-white dark:bg-zinc-800 dark:text-white"
                                        : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                                }`}
                            >
                                Terms
                            </Link>
                            <Link
                                to="/privacy"
                                className={`orq-press rounded-md px-2.5 py-1 text-xs font-medium ${
                                    activeTab === "privacy"
                                        ? "bg-zinc-900 text-white dark:bg-zinc-800 dark:text-white"
                                        : "text-zinc-600 hover:bg-zinc-200/60 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100"
                                }`}
                            >
                                Privacy
                            </Link>
                        </nav>
                    </div>

                    <div className="flex items-center gap-2">
                        <ThemeToggle />
                        <button
                            type="button"
                            onClick={() => navigate(-1)}
                            className="orq-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            Back
                        </button>
                    </div>
                </div>
            </header>

            {/* Main Content */}
            <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16">
                {/* Document Header */}
                <div className="max-w-3xl border-b border-zinc-200 pb-8 dark:border-zinc-800">
                    <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
                        {activeTab === "terms" ? (
                            <FileText className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                        ) : (
                            <Shield className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        )}
                        Effective {LAST_UPDATED}
                    </div>

                    <h1 className="mt-4 text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl dark:text-white">
                        {title}
                    </h1>
                    <p className="mt-3 text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
                        {subtitle}
                    </p>
                </div>

                <div className="mt-10 grid gap-10 lg:grid-cols-12">
                    {/* Sticky Table of Contents */}
                    <aside className="hidden lg:col-span-3 lg:block">
                        <div className="sticky top-24 space-y-2">
                            <p className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase dark:text-zinc-400">
                                On this page
                            </p>
                            <nav className="space-y-1 border-l border-zinc-200 pl-3 dark:border-zinc-800">
                                {sections.map((sec, idx) => (
                                    <a
                                        key={sec.id}
                                        href={`#${sec.id}`}
                                        className="block py-1 text-xs leading-snug text-zinc-600 transition hover:text-blue-600 dark:text-zinc-400 dark:hover:text-blue-400"
                                    >
                                        {idx + 1}. {sec.heading}
                                    </a>
                                ))}
                            </nav>
                        </div>
                    </aside>

                    {/* Reading Column */}
                    <article className="space-y-10 lg:col-span-9 lg:max-w-3xl">
                        {/* Plain-English Summary Callout */}
                        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-2xs dark:border-zinc-800 dark:bg-zinc-900/70">
                            <p className="text-xs font-semibold tracking-wider text-zinc-900 uppercase dark:text-zinc-100">
                                Plain-English Summary
                            </p>
                            <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                                {summary}
                            </p>
                        </div>

                        {/* Numbered Legal Sections */}
                        {sections.map((sec, idx) => (
                            <section
                                key={sec.id}
                                id={sec.id}
                                className="scroll-mt-24 space-y-3 border-b border-zinc-200/70 pb-8 last:border-b-0 dark:border-zinc-800/70"
                            >
                                <h2 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-white">
                                    {idx + 1}. {sec.heading}
                                </h2>

                                {sec.paragraphs.map((p, pIdx) => (
                                    <p
                                        key={pIdx}
                                        className="text-sm leading-7 text-zinc-700 dark:text-zinc-300"
                                    >
                                        {p}
                                    </p>
                                ))}

                                {sec.bullets && (
                                    <ul className="list-disc space-y-2 pl-5 text-sm leading-7 text-zinc-700 dark:text-zinc-300">
                                        {sec.bullets.map((b, bIdx) => (
                                            <li key={bIdx}>{b}</li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        ))}
                    </article>
                </div>
            </main>

            {/* Footer */}
            <footer className="border-t border-zinc-200 bg-white/60 py-8 dark:border-zinc-800 dark:bg-zinc-950">
                <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 text-xs text-zinc-500 sm:flex-row sm:px-6 dark:text-zinc-400">
                    <p>© {new Date().getFullYear()} Orqiva. All rights reserved.</p>
                    <div className="flex items-center gap-4">
                        <Link to="/terms" className="hover:text-zinc-900 dark:hover:text-white">
                            Terms of Service
                        </Link>
                        <Link to="/privacy" className="hover:text-zinc-900 dark:hover:text-white">
                            Privacy Policy
                        </Link>
                        <a
                            href={`mailto:${CONTACT_EMAIL}`}
                            className="hover:text-zinc-900 dark:hover:text-white"
                        >
                            {CONTACT_EMAIL}
                        </a>
                    </div>
                </div>
            </footer>
        </div>
    );
}

const TERMS_SECTIONS = [
    {
        id: "acceptance",
        heading: "Acceptance & Eligibility",
        paragraphs: [
            "These Terms of Service ('Terms') govern your access to and use of the Orqiva workflow automation platform, web application, APIs, and related documentation (collectively, the 'Service'). By creating an account, joining a workspace, or executing a workflow on Orqiva, you agree to be bound by these Terms.",
            "You must be at least 18 years old (or the age of majority in your jurisdiction) and legally able to enter into a binding contract. If you use Orqiva on behalf of a company or organization, you represent that you have authority to bind that organization to these Terms."
        ]
    },
    {
        id: "accounts-workspaces",
        heading: "Accounts, Workspaces & Roles",
        paragraphs: [
            "You are responsible for keeping your login credentials confidential and for all activity that occurs under your account. If you suspect unauthorized access, you should immediately change your password, revoke active sessions from Settings, and notify us.",
            "Orqiva organizes automations inside multi-tenant workspaces with role-based access control (Owner, Admin, and Member). Workspace Owners and Admins are responsible for managing member permissions, reviewing connected integrations, and ensuring team members comply with these Terms."
        ]
    },
    {
        id: "ownership",
        heading: "Your Workflows & Content Ownership",
        paragraphs: [
            "You retain full ownership of the workflow definitions, node configurations, trigger payloads, prompts, and execution outputs you create or process through Orqiva ('Customer Data').",
            "You grant Orqiva a limited, non-exclusive license to host, encrypt, queue, and execute your Customer Data solely as necessary to provide, secure, and troubleshoot the Service on your behalf. We do not sell your workflows or use your private payloads to train AI models."
        ]
    },
    {
        id: "acceptable-use",
        heading: "Acceptable Use & Automation Safety",
        paragraphs: [
            "Workflow automation gives you programmatic reach over webhooks, schedules, and external APIs. You agree to use those capabilities responsibly and in compliance with applicable laws. You may not use Orqiva to:"
        ],
        bullets: [
            "Probe, scan, or send HTTP requests targeting private, loopback, link-local, or cloud metadata networks (SSRF attacks) or attempt to bypass our network safeguards.",
            "Send unsolicited bulk emails, spam, phishing messages, or abusive webhook floods through SMTP, Slack, Discord, or HTTP nodes.",
            "Circumvent authentication, rate limits, replay protections, or workspace isolation boundaries.",
            "Automate illegal activity, distribute malware, or infringe the intellectual property or privacy rights of others."
        ]
    },
    {
        id: "third-party",
        heading: "Third-Party Integrations & AI Providers",
        paragraphs: [
            "Orqiva allows you to connect external services—including SMTP servers, Slack, Discord, REST APIs, and AI model providers such as Google Gemini and OpenAI—using credentials you supply.",
            "Your use of any third-party service is governed by that provider's own terms and privacy policy. Orqiva is not responsible for outages, rate limits, billing charges, or inaccurate outputs generated by third-party APIs or AI models."
        ]
    },
    {
        id: "security-credentials",
        heading: "Security & Credential Responsibility",
        paragraphs: [
            "We encrypt stored integration credentials at rest using authenticated encryption (AES-256-GCM) and protect webhook triggers with HMAC signature verification and replay guards. However, no system is completely immune to risk.",
            "You are responsible for scoping third-party API keys to the minimum permissions required for your workflows, rotating compromised keys promptly, and avoiding placing sensitive secrets directly in plain workflow descriptions or log messages."
        ]
    },
    {
        id: "availability",
        heading: "Service Availability & Updates",
        paragraphs: [
            "We aim to keep Orqiva reliable and responsive, but we may occasionally perform maintenance, deploy security patches, or update features. We reserve the right to modify, suspend, or discontinue non-essential features with reasonable notice where practical.",
            "Scheduled cron triggers and background worker queues are delivered on a best-effort basis unless covered by a separate written service-level agreement (SLA)."
        ]
    },
    {
        id: "termination",
        heading: "Termination & Account Deletion",
        paragraphs: [
            "You may stop using Orqiva at any time and permanently delete your account directly from the Settings page (subject to password verification). Deleting your account revokes active sessions and removes personal account data in accordance with our Privacy Policy.",
            "We may suspend or terminate access if you materially breach these Terms, create a security risk to other tenants, or abuse platform resources."
        ]
    },
    {
        id: "liability",
        heading: "Disclaimers & Limitation of Liability",
        paragraphs: [
            "THE SERVICE IS PROVIDED 'AS IS' AND 'AS AVAILABLE' WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED, INCLUDING IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT.",
            "TO THE MAXIMUM EXTENT PERMITTED BY LAW, ORQIVA AND ITS CONTRIBUTORS WILL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF DATA, REVENUE, OR PROFITS ARISING FROM YOUR USE OF THE SERVICE OR FROM AUTOMATED WORKFLOW ACTIONS."
        ]
    },
    {
        id: "changes",
        heading: "Changes to These Terms",
        paragraphs: [
            "We may revise these Terms from time to time as Orqiva evolves. When we make material changes, we will update the 'Effective' date at the top of this page and provide notice in the app where appropriate. Continued use of the Service after updated Terms take effect constitutes acceptance."
        ]
    },
    {
        id: "contact",
        heading: "Contact",
        paragraphs: [
            `Questions about these Terms can be sent to ${CONTACT_EMAIL}.`
        ]
    }
];

const PRIVACY_SECTIONS = [
    {
        id: "what-we-collect",
        heading: "Information We Collect",
        paragraphs: [
            "We collect only the information needed to run your workspaces, execute your automations, and keep accounts secure:"
        ],
        bullets: [
            "Account information: your name, email address, and salted bcrypt password hash.",
            "Workspace & workflow data: workspace names, member roles, visual node graphs, node configurations, and schedules.",
            "Execution telemetry: trigger payloads, node-by-node run logs, timestamps, and error messages stored so you can inspect and replay runs.",
            "Security & audit logs: authentication events, login lockouts, session revocations, and administrative actions."
        ]
    },
    {
        id: "how-we-use",
        heading: "How We Use Your Information",
        paragraphs: [
            "We use collected data strictly to operate and improve Orqiva—specifically to authenticate users, enforce workspace permissions, queue and execute background workflow jobs, stream real-time execution updates, prevent abuse, and diagnose technical issues.",
            "We do not sell your personal information, run third-party ad networks inside the app, or share your private workflow payloads with unrelated parties."
        ]
    },
    {
        id: "credentials-encryption",
        heading: "Integration Secrets & Password Security",
        paragraphs: [
            "Passwords are never stored in plain text; they are hashed with a unique per-password random salt using bcrypt. Integration secrets (such as SMTP passwords, Slack/Discord webhooks, and AI API keys) are encrypted at rest with AES-256-GCM before being written to PostgreSQL and are decrypted only in memory when a workflow step executes.",
            "Short-lived access tokens (HS256-pinned JWTs) and rotating HttpOnly refresh tokens protect your active sessions and detect token reuse."
        ]
    },
    {
        id: "ai-subprocessors",
        heading: "AI Nodes & External Services",
        paragraphs: [
            "When you add an AI Prompt, HTTP Request, Slack, Discord, or Email node to a workflow, Orqiva transmits only the payload and prompt data you configured to that specific external provider so the step can complete.",
            "Data sent to external providers (such as Google Gemini or OpenAI) is governed by those providers' respective privacy policies and your API agreement with them."
        ]
    },
    {
        id: "cookies-storage",
        heading: "Cookies & Local Storage",
        paragraphs: [
            "Orqiva uses minimal, strictly functional browser storage—no advertising cookies or cross-site tracking pixels:"
        ],
        bullets: [
            "An HttpOnly, SameSite refresh-token cookie to keep your session signed in securely.",
            "A localStorage preference key ('orqiva_theme') to remember your Light or Dark mode setting."
        ]
    },
    {
        id: "retention",
        heading: "Data Retention",
        paragraphs: [
            "We retain your account, workspace definitions, and execution history for as long as your account remains active or as needed to provide the Service. When you delete a workflow, integration, or workspace, associated records are removed from active databases. Security audit records may be retained briefly where necessary to investigate abuse or comply with legal obligations."
        ]
    },
    {
        id: "security-controls",
        heading: "Security Safeguards",
        paragraphs: [
            "Orqiva implements layered security controls including parameterized SQL queries, Zod schema validation, role-based access control, SSRF network filtering on outbound HTTP requests, HMAC webhook verification with Redis replay protection, and rate limiting on authentication endpoints."
        ]
    },
    {
        id: "your-rights",
        heading: "Your Controls & Privacy Rights",
        paragraphs: [
            "You have direct control over your data inside Orqiva. From the Settings page, you can update your profile name, change your password, sign out of all active devices at once, or permanently delete your account after verifying your password.",
            `Depending on where you live, you may also have rights to access, correct, export, or request deletion of personal data by emailing ${CONTACT_EMAIL}.`
        ]
    },
    {
        id: "children",
        heading: "Children's Privacy",
        paragraphs: [
            "Orqiva is designed for developers and teams and is not directed to individuals under 18. We do not knowingly collect personal information from children."
        ]
    },
    {
        id: "updates-contact",
        heading: "Updates & Contact",
        paragraphs: [
            "We may update this Privacy Policy to reflect improvements to the platform or changes in applicable law. The 'Effective' date at the top of this page shows when it was last revised.",
            `For privacy questions or data requests, contact ${CONTACT_EMAIL}.`
        ]
    }
];

export function TermsOfServicePage() {
    return (
        <LegalLayout
            activeTab="terms"
            title="Terms of Service"
            subtitle="Clear rules for building, running, and managing automations on Orqiva."
            summary="You own your workflows and data. Don't use Orqiva for spam, abuse, or probing internal networks. Third-party APIs and AI models run under your own keys and their terms. You can delete your account anytime from Settings."
            sections={TERMS_SECTIONS}
        />
    );
}

export function PrivacyPolicyPage() {
    return (
        <LegalLayout
            activeTab="privacy"
            title="Privacy Policy"
            subtitle="How Orqiva handles your account, workflow definitions, encrypted credentials, and run logs."
            summary="We collect only what's needed to run your workflows and secure your account. Passwords are salted with bcrypt, integration keys are encrypted with AES-256-GCM, we don't sell your data or run ad trackers, and you can revoke sessions or delete your account directly in Settings."
            sections={PRIVACY_SECTIONS}
        />
    );
}

import { Bot, CheckCircle2, MessageSquare, ShieldCheck, Webhook } from "lucide-react";
import OrqivaLogo from "./OrqivaLogo";
import ThemeToggle from "./ThemeToggle";

const PIPELINE_STEPS = [
    {
        icon: Webhook,
        title: "Webhook Trigger",
        meta: "POST /hooks/lead-intake",
        badge: "Verified HMAC",
        badgeTone: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
    },
    {
        icon: Bot,
        title: "AI Classifier Node",
        meta: "gemini-2.5-flash • JSON mode",
        badge: "142ms",
        badgeTone: "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/20"
    },
    {
        icon: MessageSquare,
        title: "Slack Notification",
        meta: "#ops-triage • Priority Alert",
        badge: "200 OK",
        badgeTone: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
    }
];

function AuthShell({ children }) {
    return (
        <div className="grid min-h-screen bg-zinc-50 text-zinc-950 lg:grid-cols-2 dark:bg-zinc-950 dark:text-zinc-50">
            {/* Left Panel: Symmetric Brand, Pipeline Preview & Security Footer */}
            <div className="bg-dot-grid relative hidden border-r border-zinc-200 bg-zinc-100/70 p-10 lg:flex dark:border-zinc-800/80 dark:bg-zinc-900/40">
                <div className="mx-auto flex w-full max-w-md flex-col justify-between">
                    <div>
                        <OrqivaLogo size="lg" />
                        <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                            Deterministic workflow Orchestration, Webhooks, Cron schedules & AI actions.
                        </p>
                    </div>

                    {/* Miniature DAG Pipeline Preview */}
                    <div>
                        <div className="w-full rounded-xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-950/90">
                            <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
                                <div>
                                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                                        EXAMPLE WORKFLOW
                                    </p>
                                    <p className="mt-0.5 text-sm font-semibold">
                                        Inbound Lead Router
                                    </p>
                                </div>
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-300 bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                                    Demo Preview
                                </span>
                            </div>

                            <div className="mt-4 space-y-2.5">
                                {PIPELINE_STEPS.map((step, index) => {
                                    const Icon = step.icon;
                                    return (
                                        <div key={step.title}>
                                            <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50/80 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/70">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                                                        <Icon className="h-4 w-4" />
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-medium leading-none">
                                                            {step.title}
                                                        </p>
                                                        <p className="mt-1 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                                                            {step.meta}
                                                        </p>
                                                    </div>
                                                </div>
                                                <span className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums ${step.badgeTone}`}>
                                                    {step.badge}
                                                </span>
                                            </div>
                                            {index < PIPELINE_STEPS.length - 1 && (
                                                <div className="ml-7 h-3 w-px bg-zinc-300 dark:bg-zinc-700" />
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="mt-4 flex items-center justify-between border-t border-zinc-200 pt-3 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                                <span className="inline-flex items-center gap-1.5">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                    Redis Queue + SSE Stream
                                </span>
                                <span className="font-mono tabular-nums">3 / 3 nodes</span>
                            </div>
                        </div>

                        <p className="mt-2.5 text-center text-[11px] text-zinc-500 dark:text-zinc-500">
                            Illustrative demo preview — build and run your own workflows after signing in.
                        </p>
                    </div>

                    <div className="flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                        <span className="inline-flex items-center gap-1.5">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            AES-256-GCM credentials & SSRF-guarded actions
                        </span>
                        <span>v1.0</span>
                    </div>
                </div>
            </div>

            {/* Right Panel: Form Surface */}
            <div className="relative flex flex-col justify-between p-6 sm:p-10">
                <div className="flex items-center justify-between">
                    <div className="lg:invisible">
                        <OrqivaLogo size="md" />
                    </div>
                    <ThemeToggle />
                </div>

                <div className="mx-auto w-full max-w-sm py-8">
                    {children}
                </div>

                <div className="text-center text-xs text-zinc-500 dark:text-zinc-500">
                    Visual DAG workflows, webhooks, cron schedules & AI actions.
                </div>
            </div>
        </div>
    );
}

export default AuthShell;

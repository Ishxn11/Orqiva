import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
    Activity,
    ArrowRight,
    Check,
    CheckCircle2,
    Clock,
    GitBranch,
    Globe,
    Lock,
    Mail,
    MessageSquare,
    Play,
    RotateCcw,
    ShieldCheck,
    Sparkles,
    Webhook,
    X
} from "lucide-react";
import OrqivaLogo from "../components/OrqivaLogo";
import ThemeToggle from "../components/ThemeToggle";

const DEMO_FLOWS = [
    {
        id: "lead-router",
        tab: "Inbound Lead Router",
        summary: "Verify a webhook, classify priority with Gemini, and alert Slack.",
        steps: [
            {
                icon: Webhook,
                role: "Trigger",
                title: "Webhook Trigger",
                detail: "POST /hooks/lead-intake",
                accent: "emerald",
                result: "HMAC verified"
            },
            {
                icon: Sparkles,
                role: "AI Step",
                title: "Classify Lead",
                detail: "gemini-2.5-flash · JSON mode",
                accent: "violet",
                result: "priority: high"
            },
            {
                icon: MessageSquare,
                role: "Action",
                title: "Notify Slack",
                detail: "#ops-triage · Instant alert",
                accent: "blue",
                result: "200 OK"
            }
        ],
        outputPreview: `{
  "lead": "ananya@acme.in",
  "priority": "high",
  "slack_notified": true
}`
    },
    {
        id: "order-router",
        tab: "Order Status Router",
        summary: "Check incoming order status, branch cleanly, and call your API.",
        steps: [
            {
                icon: Play,
                role: "Trigger",
                title: "Manual / API Trigger",
                detail: "payload.status = \"active\"",
                accent: "emerald",
                result: "Payload loaded"
            },
            {
                icon: GitBranch,
                role: "Condition",
                title: "Check Active Order",
                detail: "payload.status equals active",
                accent: "amber",
                result: "Branch → True"
            },
            {
                icon: Globe,
                role: "Action",
                title: "Sync Fulfillment API",
                detail: "POST https://api.store.dev/orders",
                accent: "blue",
                result: "201 Created"
            }
        ],
        outputPreview: `{
  "branch_taken": "true",
  "http_status": 201,
  "order_synced": true
}`
    },
    {
        id: "daily-digest",
        tab: "Daily Ops Digest",
        summary: "Run on a 9 AM cron schedule, summarize with AI, and email your team.",
        steps: [
            {
                icon: Clock,
                role: "Trigger",
                title: "Cron Schedule",
                detail: "0 9 * * * · Asia/Kolkata",
                accent: "emerald",
                result: "Triggered 09:00"
            },
            {
                icon: Sparkles,
                role: "AI Step",
                title: "Summarize Metrics",
                detail: "gpt-4o-mini · Concise brief",
                accent: "violet",
                result: "3 bullets ready"
            },
            {
                icon: Mail,
                role: "Action",
                title: "Send Team Email",
                detail: "SMTP · ops@company.com",
                accent: "blue",
                result: "Delivered"
            }
        ],
        outputPreview: `{
  "subject": "Daily Ops Digest — 9:00 AM",
  "recipients": ["ops@company.com"],
  "status": "sent"
}`
    }
];

const ACCENT_MAP = {
    emerald: {
        iconBg: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
        pill: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
    },
    amber: {
        iconBg: "bg-amber-500/12 text-amber-700 dark:text-amber-400",
        pill: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400"
    },
    blue: {
        iconBg: "bg-blue-500/12 text-blue-700 dark:text-blue-400",
        pill: "border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-400"
    },
    violet: {
        iconBg: "bg-violet-500/12 text-violet-700 dark:text-violet-400",
        pill: "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-400"
    }
};

const BEFORE_ITEMS = [
    "Scattered cron scripts nobody remembers how to edit",
    "Silent failures discovered hours later by angry users",
    "API keys pasted in plain text across random files",
    "No clear history of what ran, when, or why it failed"
];

const WITH_ORQIVA_ITEMS = [
    "Every workflow mapped visually on one clean DAG canvas",
    "Live execution logs streamed step-by-step via SSE",
    "Credentials encrypted at rest with AES-256-GCM",
    "Role-based workspaces (Owner, Admin, Member) & audit logs"
];

const HOW_IT_WORKS = [
    {
        step: "01",
        title: "Drop your building blocks",
        description:
            "Start with a Manual, Webhook, or Cron trigger. Chain conditions, HTTP requests, Slack, Discord, email, or AI prompts."
    },
    {
        step: "02",
        title: "Wire branches & test safely",
        description:
            "Orqiva checks for accidental loops before you save. Pass a sample JSON payload and verify every branch before activating."
    },
    {
        step: "03",
        title: "Let workers run, watch live",
        description:
            "Background BullMQ workers process your jobs reliably while real-time execution logs stream straight into your browser."
    }
];

const CAPABILITIES = [
    {
        icon: GitBranch,
        accent: "amber",
        title: "Visual DAG Canvas",
        description:
            "Drag-and-drop nodes, curved True/False branch edges, live config previews, and an interactive minimap."
    },
    {
        icon: Sparkles,
        accent: "violet",
        title: "Practical AI Actions",
        description:
            "Use Google Gemini or OpenAI inside any flow with strict JSON output mode and built-in prompt-injection fencing."
    },
    {
        icon: Lock,
        accent: "emerald",
        title: "Security Built In",
        description:
            "AES-256-GCM encrypted API keys, HMAC-verified webhooks, SSRF protection, Zod validation, and refresh token rotation."
    },
    {
        icon: Activity,
        accent: "blue",
        title: "Real Observability",
        description:
            "Step-by-step execution inspector, workspace security audit logs, Bull Board queue view, and Prometheus metrics."
    }
];

function LandingPage({ user }) {
    const [activeFlowId, setActiveFlowId] = useState(DEMO_FLOWS[0].id);
    const [completedSteps, setCompletedSteps] = useState(3);
    const [runningStep, setRunningStep] = useState(-1);
    const timersRef = useRef([]);

    const activeFlow =
        DEMO_FLOWS.find((flow) => flow.id === activeFlowId) || DEMO_FLOWS[0];

    function clearTimers() {
        timersRef.current.forEach((id) => clearTimeout(id));
        timersRef.current = [];
    }

    useEffect(() => {
        return () => clearTimers();
    }, []);

    function handleSelectFlow(flowId) {
        clearTimers();
        setActiveFlowId(flowId);
        setRunningStep(-1);
        setCompletedSteps(3);
    }

    function handleRunDemo() {
        clearTimers();
        setCompletedSteps(0);
        setRunningStep(0);

        const t1 = setTimeout(() => {
            setCompletedSteps(1);
            setRunningStep(1);
        }, 550);

        const t2 = setTimeout(() => {
            setCompletedSteps(2);
            setRunningStep(2);
        }, 1150);

        const t3 = setTimeout(() => {
            setCompletedSteps(3);
            setRunningStep(-1);
        }, 1750);

        timersRef.current = [t1, t2, t3];
    }

    const isSimulating = runningStep !== -1;

    return (
        <div className="min-h-screen bg-[#FAF9F6] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
            {/* Top Navigation */}
            <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-[#FAF9F6]/85 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/85">
                <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
                    <Link to="/" className="flex items-center gap-2">
                        <OrqivaLogo size="md" />
                    </Link>

                    <nav className="hidden items-center gap-7 text-sm font-medium text-zinc-600 md:flex dark:text-zinc-400">
                        <a
                            href="#demo"
                            className="transition hover:text-zinc-950 dark:hover:text-white"
                        >
                            Demo
                        </a>
                        <a
                            href="#how-it-works"
                            className="transition hover:text-zinc-950 dark:hover:text-white"
                        >
                            How it works
                        </a>
                        <a
                            href="#capabilities"
                            className="transition hover:text-zinc-950 dark:hover:text-white"
                        >
                            Capabilities
                        </a>
                    </nav>

                    <div className="flex items-center gap-2.5">
                        <ThemeToggle />

                        {user ? (
                            <Link
                                to="/dashboard"
                                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-500 sm:text-sm"
                            >
                                Open Dashboard
                                <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                        ) : (
                            <>
                                <Link
                                    to="/login"
                                    className="inline-flex h-9 items-center rounded-lg px-3 text-xs font-medium text-zinc-700 transition hover:bg-zinc-200/70 hover:text-zinc-950 sm:text-sm dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
                                >
                                    Sign in
                                </Link>
                                <Link
                                    to="/register"
                                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-xs transition hover:bg-blue-500 sm:text-sm"
                                >
                                    Start free
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </header>

            <main>
                {/* Hero + Interactive Demo */}
                <section id="demo" className="bg-dot-grid relative overflow-hidden border-b border-zinc-200/80 dark:border-zinc-800/80">
                    <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:py-24">
                        {/* Left Copy */}
                        <div className="lg:col-span-6">
                            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-600/20 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-500/25 dark:text-emerald-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                Visual workflow automation, built for clarity
                            </div>

                            <h1 className="mt-5 text-4xl font-bold tracking-tight text-zinc-950 sm:text-5xl sm:leading-[1.1] dark:text-white">
                                Connect your tools once.{" "}
                                <span className="text-blue-600 dark:text-blue-400">
                                    Orqiva runs them reliably.
                                </span>
                            </h1>

                            <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-600 dark:text-zinc-400">
                                Build visual workflows with webhooks, cron schedules, branching logic, HTTP APIs, and AI steps—and watch every run happen live instead of digging through mystery scripts.
                            </p>

                            <div className="mt-8 flex flex-wrap items-center gap-3">
                                <Link
                                    to={user ? "/dashboard" : "/register"}
                                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500"
                                >
                                    {user ? "Go to your workspace" : "Start building free"}
                                    <ArrowRight className="h-4 w-4" />
                                </Link>
                                <button
                                    type="button"
                                    onClick={handleRunDemo}
                                    disabled={isSimulating}
                                    className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-xl border border-zinc-300 bg-white px-5 text-sm font-semibold text-zinc-800 shadow-xs transition hover:border-zinc-400 hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
                                >
                                    <Play className="h-3.5 w-3.5 fill-current text-emerald-600 dark:text-emerald-400" />
                                    {isSimulating ? "Running demo…" : "Play interactive demo"}
                                </button>
                            </div>

                            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
                                <span className="inline-flex items-center gap-1.5">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                    No-loop DAG safety
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                    AES-256-GCM secrets
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                                    Live SSE logs
                                </span>
                            </div>
                        </div>

                        {/* Right Playable Interactive Demo Card */}
                        <div className="lg:col-span-6">
                            <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-md dark:border-zinc-800 dark:bg-zinc-900/95">
                                {/* Card Header */}
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-3.5 dark:border-zinc-800">
                                    <div>
                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                            Interactive Demo
                                        </span>
                                        <p className="mt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
                                            {activeFlow.summary}
                                        </p>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleRunDemo}
                                        disabled={isSimulating}
                                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-500 disabled:opacity-60"
                                    >
                                        {isSimulating ? (
                                            <>
                                                <RotateCcw className="h-3 w-3 animate-spin" />
                                                Running
                                            </>
                                        ) : (
                                            <>
                                                <Play className="h-3 w-3 fill-current" />
                                                Run Demo
                                            </>
                                        )}
                                    </button>
                                </div>

                                {/* Scenario Switcher */}
                                <div className="mt-3.5 flex flex-wrap gap-1.5">
                                    {DEMO_FLOWS.map((flow) => {
                                        const selected = flow.id === activeFlow.id;
                                        return (
                                            <button
                                                key={flow.id}
                                                type="button"
                                                onClick={() => handleSelectFlow(flow.id)}
                                                className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                                                    selected
                                                        ? "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950"
                                                        : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200/80 hover:text-zinc-900 dark:bg-zinc-800/80 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                                                }`}
                                            >
                                                {flow.tab}
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Step Cards */}
                                <div className="mt-4 space-y-2">
                                    {activeFlow.steps.map((step, index) => {
                                        const Icon = step.icon;
                                        const accent = ACCENT_MAP[step.accent] || ACCENT_MAP.blue;
                                        const isRunning = runningStep === index;
                                        const isDone = completedSteps > index;

                                        return (
                                            <div key={step.title}>
                                                <div
                                                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-all ${
                                                        isRunning
                                                            ? "border-blue-500 bg-blue-50/70 shadow-xs dark:border-blue-500 dark:bg-blue-950/30"
                                                            : "border-zinc-200/90 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-950/70"
                                                    }`}
                                                >
                                                    <div className="flex min-w-0 items-center gap-3">
                                                        <div
                                                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${accent.iconBg}`}
                                                        >
                                                            <Icon className="h-4 w-4" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                                                                    {step.title}
                                                                </p>
                                                                <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                                                                    {step.role}
                                                                </span>
                                                            </div>
                                                            <p className="mt-0.5 truncate font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                                                                {step.detail}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <span
                                                        className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium transition ${
                                                            isRunning
                                                                ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                                                                : isDone
                                                                    ? accent.pill
                                                                    : "border-zinc-200 bg-white text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-500"
                                                        }`}
                                                    >
                                                        {isRunning
                                                            ? "Running…"
                                                            : isDone
                                                                ? step.result
                                                                : "Waiting"}
                                                    </span>
                                                </div>

                                                {index < activeFlow.steps.length - 1 && (
                                                    <div className="ml-7 h-3 w-px bg-zinc-300 dark:bg-zinc-700" />
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Sample Output Box */}
                                <div className="mt-4 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950">
                                    <div className="flex items-center justify-between text-[11px]">
                                        <span className="font-medium text-zinc-500 dark:text-zinc-400">
                                            Illustrative step output
                                        </span>
                                        <span className="font-mono text-emerald-700 dark:text-emerald-400">
                                            {isSimulating
                                                ? `Step ${runningStep + 1} / 3`
                                                : `${completedSteps} / 3 completed`}
                                        </span>
                                    </div>
                                    <pre className="mt-1.5 overflow-x-auto font-mono text-[11px] leading-relaxed text-zinc-700 dark:text-zinc-300">
                                        {activeFlow.outputPreview}
                                    </pre>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* How It Works in 3 Steps */}
                <section id="how-it-works" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <div className="max-w-xl">
                        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                            How it works
                        </p>
                        <h2 className="mt-2 text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                            Three steps from idea to a running workflow.
                        </h2>
                        <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                            No sprawling YAML files or mystery cron jobs—just a clean visual flow you can test and inspect at any time.
                        </p>
                    </div>

                    <div className="mt-10 grid gap-5 md:grid-cols-3">
                        {HOW_IT_WORKS.map((item) => (
                            <div
                                key={item.step}
                                className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/70"
                            >
                                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/10 font-mono text-xs font-bold text-blue-700 dark:text-blue-400">
                                    {item.step}
                                </span>
                                <h3 className="mt-4 text-base font-semibold text-zinc-950 dark:text-white">
                                    {item.title}
                                </h3>
                                <p className="mt-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                                    {item.description}
                                </p>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Before vs With Orqiva */}
                <section className="border-y border-zinc-200/80 bg-white py-16 sm:py-20 dark:border-zinc-800/80 dark:bg-zinc-900/35">
                    <div className="mx-auto max-w-6xl px-4 sm:px-6">
                        <div className="max-w-xl">
                            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                Why teams switch
                            </p>
                            <h2 className="mt-2 text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                                Less glue code. More calm.
                            </h2>
                        </div>

                        <div className="mt-10 grid gap-6 md:grid-cols-2">
                            <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-6 dark:border-rose-900/40 dark:bg-rose-950/15">
                                <p className="text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-400">
                                    Without Orqiva
                                </p>
                                <ul className="mt-4 space-y-3">
                                    {BEFORE_ITEMS.map((item) => (
                                        <li
                                            key={item}
                                            className="flex items-start gap-2.5 text-sm text-zinc-700 dark:text-zinc-300"
                                        >
                                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400">
                                                <X className="h-3 w-3" />
                                            </span>
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/45 p-6 dark:border-emerald-900/40 dark:bg-emerald-950/15">
                                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                    With Orqiva
                                </p>
                                <ul className="mt-4 space-y-3">
                                    {WITH_ORQIVA_ITEMS.map((item) => (
                                        <li
                                            key={item}
                                            className="flex items-start gap-2.5 text-sm text-zinc-800 dark:text-zinc-200"
                                        >
                                            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                                                <Check className="h-3 w-3" />
                                            </span>
                                            <span>{item}</span>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Honest Capabilities Grid */}
                <section id="capabilities" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-20">
                    <div className="max-w-xl">
                        <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                            Under the hood
                        </p>
                        <h2 className="mt-2 text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                            Thoughtful engineering at every layer.
                        </h2>
                    </div>

                    <div className="mt-10 grid gap-5 sm:grid-cols-2">
                        {CAPABILITIES.map((cap) => {
                            const Icon = cap.icon;
                            const accent = ACCENT_MAP[cap.accent] || ACCENT_MAP.blue;
                            return (
                                <div
                                    key={cap.title}
                                    className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700"
                                >
                                    <div
                                        className={`flex h-10 w-10 items-center justify-center rounded-xl ${accent.iconBg}`}
                                    >
                                        <Icon className="h-5 w-5" />
                                    </div>
                                    <h3 className="mt-4 text-base font-semibold text-zinc-950 dark:text-white">
                                        {cap.title}
                                    </h3>
                                    <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
                                        {cap.description}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                </section>

                {/* Warm Closing CTA */}
                <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-6">
                    <div className="rounded-3xl border border-zinc-200 bg-white px-6 py-12 text-center shadow-sm sm:px-12 dark:border-zinc-800 dark:bg-zinc-900/80">
                        <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-700 dark:text-blue-300">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Self-hostable · Multi-tenant · Ready to build
                        </div>
                        <h2 className="mt-4 text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl dark:text-white">
                            Ready to wire up your first workflow?
                        </h2>
                        <p className="mx-auto mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
                            Create a workspace in seconds, drag a few nodes onto the canvas, and see your first live execution run right away.
                        </p>
                        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                            <Link
                                to={user ? "/dashboard" : "/register"}
                                className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-500"
                            >
                                {user ? "Open Dashboard" : "Create free account"}
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                            {!user && (
                                <Link
                                    to="/login"
                                    className="inline-flex h-11 items-center rounded-xl border border-zinc-300 bg-white px-6 text-sm font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                >
                                    Sign in
                                </Link>
                            )}
                        </div>
                    </div>
                </section>
            </main>

            {/* Footer */}
            <footer className="border-t border-zinc-200/80 bg-white/70 py-8 dark:border-zinc-800/80 dark:bg-zinc-950">
                <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-zinc-500 sm:flex-row sm:px-6 dark:text-zinc-400">
                    <div className="flex items-center gap-3">
                        <OrqivaLogo size="sm" />
                        <span>·</span>
                        <span>Built in India</span>
                    </div>
                    <div className="flex items-center gap-5">
                        <Link
                            to="/terms"
                            className="transition hover:text-zinc-900 dark:hover:text-white"
                        >
                            Terms
                        </Link>
                        <Link
                            to="/privacy"
                            className="transition hover:text-zinc-900 dark:hover:text-white"
                        >
                            Privacy
                        </Link>
                        <Link
                            to="/login"
                            className="transition hover:text-zinc-900 dark:hover:text-white"
                        >
                            Sign in
                        </Link>
                    </div>
                </div>
            </footer>
        </div>
    );
}

export default LandingPage;

import { Handle, Position } from "@xyflow/react";
import {
    Bot,
    Clock,
    CreditCard,
    FileText,
    GitBranch,
    Globe,
    Mail,
    MessageSquare,
    Play,
    SlidersHorizontal,
    Sparkles,
    Timer,
    Webhook
} from "lucide-react";

const SUBTYPE_META = {
    manual_trigger: { label: "Manual Trigger", icon: Play },
    webhook_trigger: { label: "Webhook", icon: Webhook },
    schedule_trigger: { label: "Schedule", icon: Clock },
    if_else: { label: "If / Else", icon: GitBranch },
    comparison: { label: "Comparison", icon: SlidersHorizontal },
    send_email: { label: "Send Email", icon: Mail },
    http_request: { label: "HTTP Request", icon: Globe },
    delay: { label: "Delay", icon: Timer },
    log_message: { label: "Log Message", icon: FileText },
    send_slack: { label: "Slack Message", icon: MessageSquare },
    send_discord: { label: "Discord Message", icon: MessageSquare },
    ai_prompt: { label: "AI Prompt", icon: Sparkles },
    ai_action: { label: "AI Action", icon: Bot },
    stripe_charge: { label: "Stripe", icon: CreditCard }
};

const TYPE_STYLES = {
    trigger: {
        topBar: "bg-emerald-500",
        badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25",
        selectedBorder: "border-emerald-500 ring-2 ring-emerald-500/20",
        iconBg: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
        handle: "!bg-emerald-500"
    },
    condition: {
        topBar: "bg-amber-500",
        badge: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25",
        selectedBorder: "border-amber-500 ring-2 ring-amber-500/20",
        iconBg: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
        handle: "!bg-amber-500"
    },
    action: {
        topBar: "bg-blue-500",
        badge: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/25",
        selectedBorder: "border-blue-500 ring-2 ring-blue-500/20",
        iconBg: "bg-blue-500/12 text-blue-600 dark:text-blue-400",
        handle: "!bg-blue-500"
    },
    ai: {
        topBar: "bg-violet-500",
        badge: "bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/25",
        selectedBorder: "border-violet-500 ring-2 ring-violet-500/20",
        iconBg: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
        handle: "!bg-violet-500"
    }
};

function getConfigPreview(subtype, config = {}) {
    if (!config || typeof config !== "object") return null;

    switch (subtype) {
        case "http_request": {
            const method = (config.method || "GET").toUpperCase();
            if (!config.url) return `${method} · No URL configured`;
            return `${method} ${config.url}`;
        }
        case "send_email":
            return config.to ? `To: ${config.to}` : null;
        case "schedule_trigger":
            return config.cron ? `Cron: ${config.cron}` : null;
        case "webhook_trigger":
            return config.secret ? "HMAC signature verified" : "POST webhook listener";
        case "if_else":
        case "comparison": {
            if (config.field && config.operator) {
                return `${config.field} ${config.operator} ${config.value ?? ""}`.trim();
            }
            return null;
        }
        case "delay": {
            const ms = Number(config.delayMs ?? config.duration ?? config.seconds);
            if (!Number.isFinite(ms) || ms <= 0) return null;
            if (config.seconds) return `Wait ${config.seconds}s`;
            return ms >= 1000 ? `Wait ${(ms / 1000).toFixed(1)}s` : `Wait ${ms}ms`;
        }
        case "ai_prompt":
        case "ai_action": {
            const provider = config.provider ? String(config.provider).toUpperCase() : "AI";
            const model = config.model || (config.provider === "openai" ? "gpt-4o-mini" : "gemini-2.5-flash");
            return `${provider} · ${model}`;
        }
        case "log_message":
            return config.message ? String(config.message) : null;
        case "send_slack":
        case "send_discord":
            return config.message ? String(config.message) : null;
        default:
            return null;
    }
}

function WorkflowNodeCard({ data, selected }) {
    const isAi = data.subtype === "ai_prompt" || data.subtype === "ai_action";
    const style = isAi
        ? TYPE_STYLES.ai
        : TYPE_STYLES[data.node_type] || TYPE_STYLES.action;

    const meta = SUBTYPE_META[data.subtype] || {
        label: String(data.subtype || data.node_type || "Step").replace(/_/g, " "),
        icon: Play
    };
    const Icon = meta.icon;
    const isTrigger = data.node_type === "trigger";
    const isIfElse = data.subtype === "if_else";
    const preview = getConfigPreview(data.subtype, data.config);

    return (
        <div
            className={`group relative w-[272px] overflow-visible rounded-xl border bg-white text-zinc-900 shadow-sm transition-all dark:bg-zinc-900 dark:text-zinc-100 ${
                selected
                    ? `${style.selectedBorder} shadow-md`
                    : "border-zinc-200 hover:border-zinc-300 hover:shadow-md dark:border-zinc-800 dark:hover:border-zinc-700"
            }`}
        >
            {/* Semantic top accent bar */}
            <div className={`h-1 w-full rounded-t-[11px] ${style.topBar}`} />

            {/* Input handle (Trigger nodes start the flow, so they have no input) */}
            {!isTrigger && (
                <Handle
                    type="target"
                    position={Position.Left}
                    className="!-left-[7px] !h-3.5 !w-3.5 !rounded-full !border-2 !border-white !bg-zinc-400 transition-transform hover:scale-125 dark:!border-zinc-900 dark:!bg-zinc-500"
                />
            )}

            <div className="p-3.5">
                {/* Header row */}
                <div className="flex items-start gap-2.5">
                    <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.iconBg}`}>
                        <Icon className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                                {meta.label}
                            </span>
                            <span
                                className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${style.badge}`}
                            >
                                {data.node_type}
                            </span>
                        </div>

                        <p className="mt-0.5 truncate text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
                            {data.node_name}
                        </p>
                    </div>
                </div>

                {/* Optional description */}
                {data.description && (
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {data.description}
                    </p>
                )}

                {/* Live config summary pill */}
                <div className="mt-2.5 rounded-lg border border-zinc-100 bg-zinc-50/90 px-2.5 py-1.5 font-mono text-[11px] text-zinc-600 dark:border-zinc-800/90 dark:bg-zinc-950/70 dark:text-zinc-400">
                    <span className="block truncate">
                        {preview || "Click node to configure"}
                    </span>
                </div>
            </div>

            {/* Output handles: If/Else has aligned True & False rows; others have 1 output */}
            {isIfElse ? (
                <div className="border-t border-zinc-100 bg-zinc-50/60 px-3.5 py-2 dark:border-zinc-800/80 dark:bg-zinc-950/40 rounded-b-[11px]">
                    <div className="relative flex items-center justify-between py-0.5">
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">Branch</span>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                            True
                        </span>
                        <Handle
                            type="source"
                            id="true"
                            position={Position.Right}
                            style={{ right: "-21px", top: "50%" }}
                            className="!h-3.5 !w-3.5 !rounded-full !border-2 !border-white !bg-emerald-500 transition-transform hover:scale-125 dark:!border-zinc-900"
                        />
                    </div>
                    <div className="relative mt-1 flex items-center justify-between py-0.5">
                        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">Fallback</span>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
                            False
                        </span>
                        <Handle
                            type="source"
                            id="false"
                            position={Position.Right}
                            style={{ right: "-21px", top: "50%" }}
                            className="!h-3.5 !w-3.5 !rounded-full !border-2 !border-white !bg-rose-500 transition-transform hover:scale-125 dark:!border-zinc-900"
                        />
                    </div>
                </div>
            ) : (
                <Handle
                    type="source"
                    position={Position.Right}
                    className={`!-right-[7px] !h-3.5 !w-3.5 !rounded-full !border-2 !border-white transition-transform hover:scale-125 dark:!border-zinc-900 ${style.handle}`}
                />
            )}
        </div>
    );
}

export default WorkflowNodeCard;

import { Handle, Position } from "@xyflow/react";
import {
    MessageSquare,
    Clock,
    FileText,
    GitBranch,
    Globe,
    Mail,
    Play,
    SlidersHorizontal,
    Timer,
    Webhook
} from "lucide-react";

const SUBTYPE_ICONS = {
    manual_trigger: Play,
    webhook_trigger: Webhook,
    schedule_trigger: Clock,
    if_else: GitBranch,
    comparison: SlidersHorizontal,
    send_email: Mail,
    http_request: Globe,
    delay: Timer,
    log_message: FileText,
    send_slack: MessageSquare,
    send_discord: MessageSquare,
};

const TYPE_STYLES = {
    trigger: {
        badge: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
        ring: "ring-emerald-500/60",
        iconBg: "bg-emerald-500/15 text-emerald-400"
    },
    condition: {
        badge: "bg-amber-500/15 text-amber-400 border-amber-500/30",
        ring: "ring-amber-500/60",
        iconBg: "bg-amber-500/15 text-amber-400"
    },
    action: {
        badge: "bg-blue-500/15 text-blue-400 border-blue-500/30",
        ring: "ring-blue-500/60",
        iconBg: "bg-blue-500/15 text-blue-400"
    }
};

function WorkflowNodeCard({ data, selected }) {
    const style = TYPE_STYLES[data.node_type] || TYPE_STYLES.action;
    const Icon = SUBTYPE_ICONS[data.subtype] || Play;
    const isTrigger = data.node_type === "trigger";
    const isIfElse = data.subtype === "if_else";

    return (
        <div
            className={`w-60 rounded-xl border bg-zinc-900 p-3.5 shadow-lg transition ${
                selected
                    ? `border-blue-400 ring-2 ${style.ring}`
                    : "border-zinc-700/90 hover:border-zinc-500"
            }`}
        >
            {/* Input handle (Trigger nodes start the flow, so they have no input) */}
            {!isTrigger && (
                <Handle
                    type="target"
                    position={Position.Left}
                    className="!h-3 !w-3 !border-2 !border-zinc-900 !bg-zinc-400"
                />
            )}

            <div className="flex items-start gap-3">
                <div className={`rounded-lg p-2 ${style.iconBg}`}>
                    <Icon className="h-4 w-4" />
                </div>

                <div className="min-w-0 flex-1">
                    <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${style.badge}`}
                    >
                        {data.node_type}
                    </span>

                    <p className="mt-1 truncate text-sm font-semibold text-white">
                        {data.node_name}
                    </p>

                    {data.description && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-zinc-400">
                            {data.description}
                        </p>
                    )}
                </div>
            </div>

            {/* Output handles: If/Else has True & False branches; others have 1 output */}
            {isIfElse ? (
                <>
                    <div className="mt-3 flex flex-col items-end gap-1 text-[10px] font-medium">
                        <span className="text-emerald-400">True</span>
                        <span className="text-rose-400">False</span>
                    </div>
                    <Handle
                        type="source"
                        id="true"
                        position={Position.Right}
                        style={{ top: "70%" }}
                        className="!h-3 !w-3 !border-2 !border-zinc-900 !bg-emerald-400"
                    />
                    <Handle
                        type="source"
                        id="false"
                        position={Position.Right}
                        style={{ top: "88%" }}
                        className="!h-3 !w-3 !border-2 !border-zinc-900 !bg-rose-400"
                    />
                </>
            ) : (
                <Handle
                    type="source"
                    position={Position.Right}
                    className="!h-3 !w-3 !border-2 !border-zinc-900 !bg-blue-400"
                />
            )}
        </div>
    );
}

export default WorkflowNodeCard;
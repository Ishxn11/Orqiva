import {
    Clock,
    FileText,
    GitBranch,
    Globe,
    Mail,
    Play,
    Plus,
    SlidersHorizontal,
    Timer,
    Webhook
} from "lucide-react";
import { NODE_CATALOG, NODE_CATEGORIES } from "../../utils/workflowNodes";

const SUBTYPE_ICONS = {
    manual_trigger: Play,
    webhook_trigger: Webhook,
    schedule_trigger: Clock,
    if_else: GitBranch,
    comparison: SlidersHorizontal,
    send_email: Mail,
    http_request: Globe,
    delay: Timer,
    log_message: FileText
};

const CATEGORY_TEXT = {
    emerald: "text-emerald-400",
    amber: "text-amber-400",
    blue: "text-blue-400"
};

function NodeLibrarySidebar({ onAddNodeClick }) {
    function handleDragStart(event, subtype) {
        event.dataTransfer.setData("application/orqiva-node-subtype", subtype);
        event.dataTransfer.effectAllowed = "move";
    }

    return (
        <aside className="flex h-full w-64 shrink-0 flex-col border-r border-zinc-800 bg-zinc-900">
            <div className="border-b border-zinc-800 px-4 py-3">
                <h2 className="text-sm font-semibold text-white">
                    Node Library
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500">
                    Drag onto canvas or click + to add
                </p>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-4">
                {NODE_CATEGORIES.map((category) => {
                    const items = NODE_CATALOG.filter(
                        (item) => item.node_type === category.id
                    );

                    return (
                        <div key={category.id}>
                            <h3
                                className={`mb-2 text-xs font-semibold uppercase tracking-wider ${
                                    CATEGORY_TEXT[category.accent]
                                }`}
                            >
                                {category.label}
                            </h3>

                            <div className="space-y-2">
                                {items.map((item) => {
                                    const Icon = SUBTYPE_ICONS[item.subtype] || Play;

                                    return (
                                        <div
                                            key={item.subtype}
                                            draggable
                                            onDragStart={(e) =>
                                                handleDragStart(e, item.subtype)
                                            }
                                            className="group flex cursor-grab items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-2.5 transition hover:border-zinc-600 active:cursor-grabbing"
                                        >
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <Icon
                                                    className={`h-4 w-4 shrink-0 ${
                                                        CATEGORY_TEXT[category.accent]
                                                    }`}
                                                />
                                                <div className="min-w-0">
                                                    <p className="truncate text-xs font-medium text-zinc-200">
                                                        {item.label}
                                                    </p>
                                                    <p className="truncate text-[11px] text-zinc-500">
                                                        {item.shortLabel}
                                                    </p>
                                                </div>
                                            </div>

                                            <button
                                                type="button"
                                                onClick={() => onAddNodeClick(item.subtype)}
                                                title={`Add ${item.label}`}
                                                className="cursor-pointer rounded-md p-1 text-zinc-500 transition hover:bg-zinc-800 hover:text-white"
                                            >
                                                <Plus className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
        </aside>
    );
}

export default NodeLibrarySidebar;
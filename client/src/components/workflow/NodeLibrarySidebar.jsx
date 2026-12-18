import { useMemo, useState } from "react";
import {
    Bot,
    Clock,
    FileText,
    GitBranch,
    Globe,
    GripVertical,
    Mail,
    MessageSquare,
    Play,
    Plus,
    Search,
    SlidersHorizontal,
    Sparkles,
    Timer,
    Webhook,
    X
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
    log_message: FileText,
    send_slack: MessageSquare,
    send_discord: MessageSquare,
    ai_prompt: Sparkles,
    ai_action: Bot
};

const ACCENT_STYLES = {
    emerald: {
        dot: "bg-emerald-500",
        label: "text-emerald-700 dark:text-emerald-400",
        iconBg: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
    },
    amber: {
        dot: "bg-amber-500",
        label: "text-amber-700 dark:text-amber-400",
        iconBg: "bg-amber-500/10 text-amber-600 dark:text-amber-400"
    },
    blue: {
        dot: "bg-blue-500",
        label: "text-blue-700 dark:text-blue-400",
        iconBg: "bg-blue-500/10 text-blue-600 dark:text-blue-400"
    },
    violet: {
        dot: "bg-violet-500",
        label: "text-violet-700 dark:text-violet-400",
        iconBg: "bg-violet-500/10 text-violet-600 dark:text-violet-400"
    }
};

function NodeLibrarySidebar({ onAddNodeClick }) {
    const [searchQuery, setSearchQuery] = useState("");

    const normalizedQuery = searchQuery.trim().toLowerCase();

    const filteredCategories = useMemo(() => {
        return NODE_CATEGORIES.map((category) => {
            const items = NODE_CATALOG.filter((item) => {
                if (item.node_type !== category.id) return false;
                if (!normalizedQuery) return true;
                return (
                    item.label.toLowerCase().includes(normalizedQuery) ||
                    (item.shortLabel || "").toLowerCase().includes(normalizedQuery) ||
                    item.subtype.toLowerCase().includes(normalizedQuery)
                );
            });
            return { ...category, items };
        }).filter((cat) => cat.items.length > 0);
    }, [normalizedQuery]);

    function handleDragStart(event, subtype) {
        event.dataTransfer.setData("application/orqiva-node-subtype", subtype);
        event.dataTransfer.effectAllowed = "move";
    }

    return (
        <aside className="flex h-full w-72 shrink-0 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
            {/* Aligned h-11 Header (matches Inspector header line) */}
            <div className="flex h-11 shrink-0 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-900 dark:text-zinc-100">
                    Node Library
                </h2>
                <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 dark:bg-zinc-900 dark:text-zinc-400">
                    {NODE_CATALOG.length}
                </span>
            </div>

            {/* Search bar */}
            <div className="shrink-0 px-3.5 pt-3 pb-1">
                <div className="relative">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search nodes…"
                        className="w-full rounded-lg border border-zinc-200 bg-zinc-50 py-1.5 pr-7 pl-8 text-xs text-zinc-900 placeholder-zinc-400 transition focus:border-blue-500 focus:bg-white dark:focus:bg-zinc-900 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-blue-500"
                    />
                    {searchQuery && (
                        <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            aria-label="Clear search"
                            className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
                        >
                            <X className="h-3 w-3" />
                        </button>
                    )}
                </div>
            </div>

            {/* Node Categories */}
            <div className="flex-1 space-y-4 overflow-y-auto px-3.5 py-3">
                {filteredCategories.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-zinc-200 p-5 text-center text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                        No nodes match "{searchQuery}".
                    </div>
                ) : (
                    filteredCategories.map((category) => {
                        const catAccent = ACCENT_STYLES[category.accent] || ACCENT_STYLES.blue;

                        return (
                            <div key={category.id}>
                                <div className="mb-1.5 flex items-center justify-between px-0.5">
                                    <div className="flex items-center gap-1.5">
                                        <span className={`h-1.5 w-1.5 rounded-full ${catAccent.dot}`} />
                                        <h3
                                            className={`text-[11px] font-semibold uppercase tracking-wider ${catAccent.label}`}
                                        >
                                            {category.label}
                                        </h3>
                                    </div>
                                    <span className="text-[10px] font-medium text-zinc-400 dark:text-zinc-500">
                                        {category.items.length}
                                    </span>
                                </div>

                                <div className="space-y-1.5">
                                    {category.items.map((item) => {
                                        const isAi =
                                            item.subtype === "ai_prompt" ||
                                            item.subtype === "ai_action";
                                        const itemAccent = isAi ? ACCENT_STYLES.violet : catAccent;
                                        const Icon = SUBTYPE_ICONS[item.subtype] || Play;

                                        return (
                                            <div
                                                key={item.subtype}
                                                draggable
                                                onDragStart={(e) =>
                                                    handleDragStart(e, item.subtype)
                                                }
                                                className="group flex cursor-grab items-center justify-between gap-2 rounded-xl border border-zinc-200/90 bg-zinc-50/70 px-2.5 py-2 transition hover:border-zinc-300 hover:bg-white hover:shadow-xs active:cursor-grabbing dark:border-zinc-800/90 dark:bg-zinc-900/60 dark:hover:border-zinc-700 dark:hover:bg-zinc-900"
                                            >
                                                <div className="flex min-w-0 items-center gap-2.5">
                                                    <div
                                                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${itemAccent.iconBg}`}
                                                    >
                                                        <Icon className="h-3.5 w-3.5" />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-100">
                                                            {item.label}
                                                        </p>
                                                        <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                                                            {item.shortLabel}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex shrink-0 items-center gap-0.5">
                                                    <GripVertical className="h-3.5 w-3.5 text-zinc-300 opacity-0 transition group-hover:opacity-100 dark:text-zinc-600" />
                                                    <button
                                                        type="button"
                                                        onClick={() => onAddNodeClick(item.subtype)}
                                                        title={`Add ${item.label}`}
                                                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-zinc-400 transition hover:bg-zinc-200/80 hover:text-zinc-900 dark:text-zinc-500 dark:hover:bg-zinc-800 dark:hover:text-white"
                                                    >
                                                        <Plus className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })
                )}
            </div>

            {/* Footer tip */}
            <div className="flex h-10 shrink-0 items-center border-t border-zinc-200 bg-zinc-50/70 px-4 text-[11px] text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900/40 dark:text-zinc-400">
                Drag onto canvas or click <span className="mx-1 font-semibold">+</span> to insert.
            </div>
        </aside>
    );
}

export default NodeLibrarySidebar;

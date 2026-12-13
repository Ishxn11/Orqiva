import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    Background,
    Controls,
    MiniMap,
    ReactFlow,
    ReactFlowProvider,
    addEdge,
    useEdgesState,
    useNodesState,
    useReactFlow
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
    ArrowLeft,
    CheckCircle2,
    Play,
    Power,
    PowerOff,
    Save,
    ShieldAlert
} from "lucide-react";
import WorkflowNodeCard from "../components/workflow/WorkflowNodeCard";
import NodeLibrarySidebar from "../components/workflow/NodeLibrarySidebar";
import NodeConfigPanel from "../components/workflow/NodeConfigPanel";
import {
    activateWorkflow,
    deactivateWorkflow,
    getWorkflow,
    runWorkflow,
    updateWorkflow
} from "../services/api";
import {
    createFlowNodeFromTemplate,
    getNodeTemplate
} from "../utils/workflowNodes";
import {
    validateWorkflowGraph,
    wouldCreateCycle
} from "../utils/workflowValidator";

const nodeTypes = {
    orqivaNode: WorkflowNodeCard
};

const STATUS_BADGE_STYLES = {
    draft: "border-amber-500/30 bg-amber-500/10 text-amber-400",
    active: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
    inactive: "border-zinc-700 bg-zinc-800 text-zinc-400"
};

function dbNodeToFlowNode(dbNode) {
    return {
        id: String(dbNode.node_id),
        type: "orqivaNode",
        position: {
            x: Number(dbNode.position_x) || 0,
            y: Number(dbNode.position_y) || 0
        },
        data: {
            node_type: dbNode.node_type,
            subtype: dbNode.node_config?.subtype || "log_message",
            node_name: dbNode.node_name,
            description: dbNode.node_config?.description || "",
            config: dbNode.node_config?.config || {}
        }
    };
}

function dbEdgeToFlowEdge(dbEdge) {
    const handle = dbEdge.source_handle || null;
    const label =
        handle === "true" ? "True" : handle === "false" ? "False" : undefined;

    return {
        id: `e_${dbEdge.edge_id}`,
        source: String(dbEdge.source_node),
        target: String(dbEdge.target_node),
        sourceHandle: handle,
        animated: true,
        label,
        style: { stroke: "#60a5fa", strokeWidth: 2 }
    };
}

function WorkflowEditorInner() {
    const { id } = useParams();
    const navigate = useNavigate();
    const reactFlowWrapper = useRef(null);
    const { screenToFlowPosition, fitView } = useReactFlow();

    const [loadingWorkflow, setLoadingWorkflow] = useState(true);
    const [loadError, setLoadError] = useState("");

    const [workflowName, setWorkflowName] = useState("");
    const [workflowDescription, setWorkflowDescription] = useState("");
    const [workflowStatus, setWorkflowStatus] = useState("draft");

    const [nodes, setNodes, onNodesChangeBase] = useNodesState([]);
    const [edges, setEdges, onEdgesChangeBase] = useEdgesState([]);
    const [selectedNodeId, setSelectedNodeId] = useState(null);

    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const [saving, setSaving] = useState(false);
    const [togglingStatus, setTogglingStatus] = useState(false);
    const [running, setRunning] = useState(false);
    const [lastRunId, setLastRunId] = useState(null);

    const [runModalOpen, setRunModalOpen] = useState(false);
    const [testPayloadText, setTestPayloadText] = useState(
        JSON.stringify(
            { status: "active", amount: 250, source: "manual_editor_run" },
            null,
            2
        )
    );

    const [validationErrors, setValidationErrors] = useState([]);
    const [statusBanner, setStatusBanner] = useState("");

    const selectedNode = useMemo(
        () => nodes.find((n) => n.id === selectedNodeId) || null,
        [nodes, selectedNodeId]
    );

    useEffect(() => {
        async function fetchWorkflowData() {
            setLoadingWorkflow(true);
            setLoadError("");
            try {
                const data = await getWorkflow(id);
                setWorkflowName(data.workflow.name || "");
                setWorkflowDescription(data.workflow.description || "");
                setWorkflowStatus(data.workflow.status || "draft");

                const hydratedNodes = (data.nodes || []).map(dbNodeToFlowNode);
                const hydratedEdges = (data.edges || []).map(dbEdgeToFlowEdge);

                setNodes(hydratedNodes);
                setEdges(hydratedEdges);
                setHasUnsavedChanges(false);

                if (hydratedNodes.length > 0) {
                    setTimeout(() => fitView({ padding: 0.2 }), 60);
                }
            } catch (err) {
                setLoadError(err.message || "Unable to load workflow.");
            } finally {
                setLoadingWorkflow(false);
            }
        }

        fetchWorkflowData();
    }, [id, setNodes, setEdges, fitView]);

    const onNodesChange = useCallback(
        (changes) => {
            onNodesChangeBase(changes);
            const isMutation = changes.some(
                (c) => c.type === "position" || c.type === "remove"
            );
            if (isMutation) {
                setHasUnsavedChanges(true);
            }
        },
        [onNodesChangeBase]
    );

    const onEdgesChange = useCallback(
        (changes) => {
            onEdgesChangeBase(changes);
            if (changes.some((c) => c.type === "remove")) {
                setHasUnsavedChanges(true);
            }
        },
        [onEdgesChangeBase]
    );

    const onConnect = useCallback(
        (params) => {
            setValidationErrors([]);
            setStatusBanner("");

            if (params.source === params.target) {
                setValidationErrors(["Nodes cannot connect to themselves."]);
                return;
            }

            const targetNode = nodes.find((n) => n.id === params.target);
            if (targetNode?.data?.node_type === "trigger") {
                setValidationErrors(["Trigger nodes cannot receive incoming connections."]);
                return;
            }

            const duplicate = edges.some(
                (e) => e.source === params.source && e.target === params.target
            );
            if (duplicate) {
                setValidationErrors(["A connection between these two nodes already exists."]);
                return;
            }

            if (wouldCreateCycle(nodes, edges, params)) {
                setValidationErrors(["Cyclic connections are not allowed (loops are rejected)."]);
                return;
            }

            const edgeLabel =
                params.sourceHandle === "true"
                    ? "True"
                    : params.sourceHandle === "false"
                        ? "False"
                        : undefined;

            setEdges((eds) =>
                addEdge(
                    {
                        ...params,
                        animated: true,
                        label: edgeLabel,
                        style: { stroke: "#60a5fa", strokeWidth: 2 }
                    },
                    eds
                )
            );
            setHasUnsavedChanges(true);
        },
        [nodes, edges, setEdges]
    );

    const handleDragOver = useCallback((event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
    }, []);

    const handleDrop = useCallback(
        (event) => {
            event.preventDefault();
            const subtype = event.dataTransfer.getData("application/orqiva-node-subtype");
            const template = getNodeTemplate(subtype);
            if (!template) return;

            const position = screenToFlowPosition({
                x: event.clientX,
                y: event.clientY
            });

            const newNode = createFlowNodeFromTemplate(template, position);
            setNodes((nds) => [...nds, newNode]);
            setSelectedNodeId(newNode.id);
            setHasUnsavedChanges(true);
        },
        [screenToFlowPosition, setNodes]
    );

    const handleAddNodeClick = useCallback(
        (subtype) => {
            const template = getNodeTemplate(subtype);
            if (!template) return;

            const offset = nodes.length * 40;
            const newNode = createFlowNodeFromTemplate(template, {
                x: 160 + offset,
                y: 140 + (nodes.length % 4) * 50
            });

            setNodes((nds) => [...nds, newNode]);
            setSelectedNodeId(newNode.id);
            setHasUnsavedChanges(true);
        },
        [nodes.length, setNodes]
    );

    const handleSaveNodeConfig = useCallback(
        (nodeId, updatedData) => {
            setNodes((nds) =>
                nds.map((node) =>
                    node.id === nodeId ? { ...node, data: updatedData } : node
                )
            );
            setValidationErrors([]);
            setHasUnsavedChanges(true);
        },
        [setNodes]
    );

    const handleDeleteNode = useCallback(
        (nodeId) => {
            setNodes((nds) => nds.filter((n) => n.id !== nodeId));
            setEdges((eds) =>
                eds.filter((e) => e.source !== nodeId && e.target !== nodeId)
            );
            setSelectedNodeId(null);
            setHasUnsavedChanges(true);
        },
        [setNodes, setEdges]
    );

    const handleValidateWorkflow = useCallback(() => {
        const errors = validateWorkflowGraph({
            name: workflowName,
            nodes,
            edges
        });

        if (errors.length > 0) {
            setValidationErrors(errors);
            setStatusBanner("");
        } else {
            setValidationErrors([]);
            setStatusBanner("Workflow validation passed!");
        }
    }, [workflowName, nodes, edges]);

    const handleSaveWorkflow = useCallback(async () => {
        setStatusBanner("");
        setLastRunId(null);
        const errors = validateWorkflowGraph({
            name: workflowName,
            nodes,
            edges
        });

        if (errors.length > 0) {
            setValidationErrors(errors);
            return;
        }

        setValidationErrors([]);
        setSaving(true);

        try {
            const payload = {
                name: workflowName.trim(),
                description: workflowDescription,
                nodes: nodes.map((n) => ({
                    id: n.id,
                    node_type: n.data.node_type,
                    subtype: n.data.subtype,
                    node_name: n.data.node_name,
                    description: n.data.description || "",
                    config: n.data.config || {},
                    position_x: Math.round(n.position.x),
                    position_y: Math.round(n.position.y)
                })),
                edges: edges.map((e) => ({
                    source: e.source,
                    target: e.target,
                    source_handle: e.sourceHandle || null
                }))
            };

            const data = await updateWorkflow(id, payload);

            setWorkflowName(data.workflow.name);
            setWorkflowDescription(data.workflow.description || "");
            setWorkflowStatus(data.workflow.status);
            setNodes((data.nodes || []).map(dbNodeToFlowNode));
            setEdges((data.edges || []).map(dbEdgeToFlowEdge));
            setSelectedNodeId(null);
            setHasUnsavedChanges(false);
            setStatusBanner("Workflow saved to PostgreSQL.");
        } catch (err) {
            setValidationErrors([err.message || "Failed to save workflow."]);
        } finally {
            setSaving(false);
        }
    }, [id, workflowName, workflowDescription, nodes, edges, setNodes, setEdges]);

    const handleToggleActive = useCallback(async () => {
        if (hasUnsavedChanges) {
            setValidationErrors([
                "You have unsaved changes. Save the workflow before changing its status."
            ]);
            return;
        }

        setValidationErrors([]);
        setStatusBanner("");
        setLastRunId(null);
        setTogglingStatus(true);

        try {
            if (workflowStatus === "active") {
                const data = await deactivateWorkflow(id);
                setWorkflowStatus(data.workflow.status);
                setStatusBanner("Workflow deactivated.");
            } else {
                const data = await activateWorkflow(id);
                setWorkflowStatus(data.workflow.status);
                setStatusBanner("Workflow activated.");
            }
        } catch (err) {
            setValidationErrors([err.message || "Failed to update workflow status."]);
        } finally {
            setTogglingStatus(false);
        }
    }, [id, workflowStatus, hasUnsavedChanges]);

    const handleRunWorkflow = useCallback(
        async (e) => {
            if (e) e.preventDefault();
            if (hasUnsavedChanges) {
                setValidationErrors([
                    "You have unsaved changes. Save the workflow before running."
                ]);
                setRunModalOpen(false);
                return;
            }

            let parsedPayload = {};
            try {
                parsedPayload = testPayloadText.trim()
                    ? JSON.parse(testPayloadText)
                    : {};
            } catch {
                setValidationErrors(["Test payload must be valid JSON."]);
                return;
            }

            setValidationErrors([]);
            setStatusBanner("");
            setLastRunId(null);
            setRunning(true);

            try {
                const data = await runWorkflow(id, parsedPayload);
                setRunModalOpen(false);
                setLastRunId(data.run.run_id);
               setStatusBanner(
    data.queued
        ? `Run #${data.run.run_id} queued in BullMQ worker.`
        : `Run #${data.run.run_id} finished with status "${data.run.status}" (${data.logs.length} steps).`
);
            } catch (err) {
                setValidationErrors([err.message || "Failed to execute workflow."]);
            } finally {
                setRunning(false);
            }
        },
        [id, hasUnsavedChanges, testPayloadText]
    );

    if (loadingWorkflow) {
        return (
            <div className="flex h-screen items-center justify-center bg-zinc-950 text-sm text-zinc-400">
                Loading workflow canvas...
            </div>
        );
    }

    if (loadError) {
        return (
            <div className="flex h-screen flex-col items-center justify-center bg-zinc-950 px-6 text-center text-white">
                <ShieldAlert className="h-10 w-10 text-red-400" />
                <h2 className="mt-4 text-xl font-bold">Unable to open workflow</h2>
                <p className="mt-2 text-sm text-zinc-400">{loadError}</p>
                <button
                    type="button"
                    onClick={() => navigate("/workflows")}
                    className="mt-6 cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                >
                    Back to Workflows
                </button>
            </div>
        );
    }

    return (
        <div className="flex h-screen flex-col bg-zinc-950 text-white">
            <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-zinc-800 bg-zinc-900 px-4">
                <div className="flex min-w-0 items-center gap-3">
                    <button
                        type="button"
                        onClick={() => navigate("/workflows")}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Workflows
                    </button>

                    <input
                        type="text"
                        value={workflowName}
                        onChange={(e) => {
                            setWorkflowName(e.target.value);
                            setHasUnsavedChanges(true);
                        }}
                        className="w-48 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-white hover:border-zinc-700 focus:border-blue-500 focus:bg-zinc-950 focus:outline-none sm:w-72"
                    />

                    <span
                        className={`hidden rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize sm:inline-block ${
                            STATUS_BADGE_STYLES[workflowStatus] || STATUS_BADGE_STYLES.draft
                        }`}
                    >
                        {workflowStatus}
                    </span>

                    {hasUnsavedChanges && (
                        <span className="hidden text-xs text-amber-400 lg:inline">
                            ● Unsaved changes
                        </span>
                    )}
                </div>

                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={() => fitView({ padding: 0.2 })}
                        className="hidden cursor-pointer rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-300 hover:bg-zinc-800 sm:inline-block"
                    >
                        Fit View
                    </button>

                    <button
                        type="button"
                        onClick={handleValidateWorkflow}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
                    >
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        Validate
                    </button>

                    <button
                        type="button"
                        disabled={togglingStatus || saving}
                        onClick={handleToggleActive}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-50 ${
                            workflowStatus === "active"
                                ? "border-amber-500/40 text-amber-400 hover:bg-amber-500/10"
                                : "border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/10"
                        }`}
                    >
                        {workflowStatus === "active" ? (
                            <>
                                <PowerOff className="h-3.5 w-3.5" />
                                Deactivate
                            </>
                        ) : (
                            <>
                                <Power className="h-3.5 w-3.5" />
                                Activate
                            </>
                        )}
                    </button>

                    <button
                        type="button"
                        disabled={running || saving}
                        onClick={() => setRunModalOpen(true)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                    >
                        <Play className="h-3.5 w-3.5" />
                        {running ? "Running..." : "Run Now"}
                    </button>

                    <button
                        type="button"
                        disabled={saving}
                        onClick={handleSaveWorkflow}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500 disabled:opacity-50"
                    >
                        <Save className="h-3.5 w-3.5" />
                        {saving ? "Saving..." : "Save"}
                    </button>
                </div>
            </header>

            {validationErrors.length > 0 && (
                <div className="flex items-start justify-between gap-4 border-b border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
                    <div className="flex items-start gap-2">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                        <ul className="list-disc space-y-0.5 pl-4">
                            {validationErrors.map((err) => (
                                <li key={err}>{err}</li>
                            ))}
                        </ul>
                    </div>
                    <button
                        type="button"
                        onClick={() => setValidationErrors([])}
                        className="cursor-pointer text-red-400 hover:underline"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            {statusBanner && (
                <div className="flex items-center justify-between border-b border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-300">
                    <div>
                        <span>{statusBanner}</span>
                        {lastRunId && (
                            <button
                                type="button"
                                onClick={() => navigate(`/executions?runId=${lastRunId}`)}
                                className="ml-3 cursor-pointer font-semibold text-emerald-200 underline hover:text-white"
                            >
                                View Logs →
                            </button>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setStatusBanner("");
                            setLastRunId(null);
                        }}
                        className="cursor-pointer text-emerald-400 hover:underline"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            <div className="flex min-h-0 flex-1">
                <NodeLibrarySidebar onAddNodeClick={handleAddNodeClick} />

                <div
                    ref={reactFlowWrapper}
                    className="relative flex-1 bg-zinc-950"
                    onDragOver={handleDragOver}
                    onDrop={handleDrop}
                >
                    <ReactFlow
                        nodes={nodes}
                        edges={edges}
                        nodeTypes={nodeTypes}
                        onNodesChange={onNodesChange}
                        onEdgesChange={onEdgesChange}
                        onConnect={onConnect}
                        onNodeClick={(_, node) => setSelectedNodeId(node.id)}
                        onPaneClick={() => setSelectedNodeId(null)}
                        deleteKeyCode={["Backspace", "Delete"]}
                        colorMode="dark"
                        fitView
                    >
                        <Background color="#27272a" gap={20} />
                        <Controls />
                        <MiniMap
                            nodeStrokeWidth={3}
                            pannable
                            zoomable
                            className="!bg-zinc-900 !border !border-zinc-800"
                        />
                    </ReactFlow>
                </div>

                <NodeConfigPanel
                    workflowId={id}
                    selectedNode={selectedNode}
                    onSaveConfig={handleSaveNodeConfig}
                    onDeleteNode={handleDeleteNode}
                />
            </div>

            {runModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
                    <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                        <h3 className="text-base font-semibold text-white">
                            Run Workflow with Test Payload
                        </h3>
                        <p className="mt-1 text-xs text-zinc-400">
                            Pass a JSON object to test conditions and template variables (e.g., {"{{payload.status}}"}).
                        </p>
                        <form onSubmit={handleRunWorkflow} className="mt-4 space-y-4">
                            <textarea
                                rows={6}
                                value={testPayloadText}
                                onChange={(e) => setTestPayloadText(e.target.value)}
                                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3 font-mono text-xs text-white focus:border-blue-500 focus:outline-none"
                            />
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setRunModalOpen(false)}
                                    className="cursor-pointer rounded-lg border border-zinc-700 px-3.5 py-2 text-xs text-zinc-300 hover:bg-zinc-800"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={running}
                                    className="cursor-pointer rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                                >
                                    {running ? "Running..." : "Execute Run"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

function WorkflowEditorPage() {
    return (
        <ReactFlowProvider>
            <WorkflowEditorInner />
        </ReactFlowProvider>
    );
}

export default WorkflowEditorPage;
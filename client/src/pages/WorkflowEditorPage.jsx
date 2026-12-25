import WorkflowMiniMap from "../components/workflow/WorkflowMiniMap";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Background,
  BackgroundVariant,
  Controls,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  GitBranch,
  Loader2,
  Maximize2,
  Play,
  Plus,
  Power,
  PowerOff,
  RotateCcw,
  Save,
  ShieldAlert,
  Terminal,
  X,
} from "lucide-react";
import { useTheme } from "../context/ThemeContext";
import ThemeToggle from "../components/ThemeToggle";
import WorkflowNodeCard from "../components/workflow/WorkflowNodeCard";
import NodeLibrarySidebar from "../components/workflow/NodeLibrarySidebar";
import NodeConfigPanel from "../components/workflow/NodeConfigPanel";
import {
  activateWorkflow,
  deactivateWorkflow,
  getRunDetails,
  getWorkflow,
  runWorkflow,
  updateWorkflow,
} from "../services/api";
import {
  createFlowNodeFromTemplate,
  getNodeTemplate,
} from "../utils/workflowNodes";
import {
  validateWorkflowGraph,
  wouldCreateCycle,
} from "../utils/workflowValidator";

const nodeTypes = {
  orqivaNode: WorkflowNodeCard,
};

const STATUS_BADGE_STYLES = {
  draft:
    "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  active:
    "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  inactive:
    "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
};

const RUN_STATUS_STYLES = {
  completed:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  failed: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
  running: "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  queued:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  cancelled:
    "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400",
};

const PAYLOAD_PRESETS = [
  {
    label: "Paid Order",
    value: { orderId: "ORD-1042", status: "paid", amount: 250 },
  },
  {
    label: "Active Order",
    value: { status: "active", amount: 250, source: "manual_editor_run" },
  },
  {
    label: "Failed Payment",
    value: {
      status: "failed",
      amount: 99,
      reason: "card_declined",
      source: "stripe_test",
    },
  },
  {
    label: "Empty {}",
    value: {},
  },
];

function formatDuration(startedAt, completedAt) {
  if (!startedAt || !completedAt) return null;
  const ms = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  if (Number.isNaN(ms)) return null;
  if (ms < 1000) return `${Math.max(0, ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

function buildStyledEdge(edgeBase, isDark) {
  const handle = edgeBase.sourceHandle || null;
  const isTrue = handle === "true";
  const isFalse = handle === "false";

  const stroke = isTrue
    ? "#10b981"
    : isFalse
      ? "#f43f5e"
      : isDark
        ? "#60a5fa"
        : "#3b82f6";

  const label = isTrue ? "True" : isFalse ? "False" : undefined;

  return {
    ...edgeBase,
    sourceHandle: handle,
    type: "default",
    animated: true,
    label,
    labelStyle: {
      fill: isTrue
        ? "#059669"
        : isFalse
          ? "#e11d48"
          : isDark
            ? "#e4e4e7"
            : "#27272a",
      fontWeight: 600,
      fontSize: 11,
    },
    labelBgStyle: {
      fill: isDark ? "#18181b" : "#ffffff",
      fillOpacity: 0.95,
      stroke: isDark ? "#27272a" : "#e4e4e7",
      strokeWidth: 1,
    },
    labelBgPadding: [6, 3],
    labelBgBorderRadius: 6,
    markerEnd: {
      type: MarkerType.ArrowClosed,
      width: 16,
      height: 16,
      color: stroke,
    },
    style: { stroke, strokeWidth: 2 },
  };
}

function dbNodeToFlowNode(dbNode) {
  return {
    id: String(dbNode.node_id),
    type: "orqivaNode",
    position: {
      x: Number(dbNode.position_x) || 0,
      y: Number(dbNode.position_y) || 0,
    },
    data: {
      node_type: dbNode.node_type,
      subtype: dbNode.node_config?.subtype || "log_message",
      node_name: dbNode.node_name,
      description: dbNode.node_config?.description || "",
      config: dbNode.node_config?.config || {},
    },
  };
}

function dbEdgeToFlowEdge(dbEdge, isDark) {
  return buildStyledEdge(
    {
      id: `e_${dbEdge.edge_id}`,
      source: String(dbEdge.source_node),
      target: String(dbEdge.target_node),
      sourceHandle: dbEdge.source_handle || null,
    },
    isDark,
  );
}

function WorkflowEditorInner() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { theme } = useTheme();
  const isDark = theme === "dark";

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

  // Live Run Output Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerExpanded, setDrawerExpanded] = useState(false);
  const [drawerRun, setDrawerRun] = useState(null);
  const [drawerLogs, setDrawerLogs] = useState([]);
  const [selectedStepIdx, setSelectedStepIdx] = useState(0);
  const [pollingRun, setPollingRun] = useState(false);
  const lastPayloadRef = useRef(PAYLOAD_PRESETS[0].value);
  const pollTimerRef = useRef(null);

  const [runModalOpen, setRunModalOpen] = useState(false);
  const [testPayloadText, setTestPayloadText] = useState(
    JSON.stringify(PAYLOAD_PRESETS[0].value, null, 2),
  );

  const [validationErrors, setValidationErrors] = useState([]);
  const [statusBanner, setStatusBanner] = useState("");
  const [toastVisible, setToastVisible] = useState(false);
  const [toastHovered, setToastHovered] = useState(false);
  const clearToastTimeoutRef = useRef(null);

  const hasToast = validationErrors.length > 0 || Boolean(statusBanner);

  const stopPolling = useCallback(() => {
    if (pollTimerRef.current) {
      clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setPollingRun(false);
  }, []);

  useEffect(() => {
    return () => stopPolling();
  }, [stopPolling]);

  const pollRunUntilDone = useCallback(
    async (runId, attempt = 0) => {
      if (!runId || attempt > 35) {
        stopPolling();
        return;
      }
      setPollingRun(true);
      try {
        const details = await getRunDetails(runId);
        if (details?.run) {
          setDrawerRun(details.run);
          setDrawerLogs(details.logs || []);
          const terminal = ["completed", "failed", "cancelled"].includes(
            details.run.status,
          );
          if (terminal) {
            stopPolling();
            return;
          }
        }
      } catch {
        // Keep polling briefly in case worker is still writing
      }

      pollTimerRef.current = setTimeout(() => {
        pollRunUntilDone(runId, attempt + 1);
      }, 900);
    },
    [stopPolling],
  );

  const dismissToast = useCallback(() => {
    setToastVisible(false);
    clearTimeout(clearToastTimeoutRef.current);
    clearToastTimeoutRef.current = setTimeout(() => {
      setValidationErrors([]);
      setStatusBanner("");
    }, 220);
  }, []);

  useEffect(() => {
    clearTimeout(clearToastTimeoutRef.current);
    if (!hasToast) {
      setToastVisible(false);
      return;
    }
    const raf = requestAnimationFrame(() => setToastVisible(true));
    return () => cancelAnimationFrame(raf);
  }, [hasToast, statusBanner, validationErrors]);

  useEffect(() => {
    if (!hasToast || toastHovered) return;

    const duration =
      validationErrors.length > 0 ? 6000 : lastRunId ? 5000 : 3500;

    const timer = setTimeout(() => {
      dismissToast();
    }, duration);

    return () => clearTimeout(timer);
  }, [
    hasToast,
    toastHovered,
    validationErrors,
    statusBanner,
    lastRunId,
    dismissToast,
  ]);

  useEffect(() => {
    return () => clearTimeout(clearToastTimeoutRef.current);
  }, []);

  useEffect(() => {
    if (!runModalOpen) return;
    function onKeyDown(e) {
      if (e.key === "Escape") setRunModalOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [runModalOpen]);

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId],
  );

  const reactFlowStyle = useMemo(
    () =>
      isDark
        ? {
            backgroundColor: "#09090b",
            "--xy-background-color": "#09090b",
            "--xy-controls-button-background-color": "#18181b",
            "--xy-controls-button-background-color-hover": "#27272a",
            "--xy-controls-button-color": "#e4e4e7",
            "--xy-controls-button-border-color": "#27272a",
            "--xy-minimap-background-color": "#18181b",
            "--xy-attribution-background-color": "transparent",
          }
        : {
            backgroundColor: "#f4f4f5",
            "--xy-background-color": "#f4f4f5",
            "--xy-controls-button-background-color": "#ffffff",
            "--xy-controls-button-background-color-hover": "#f4f4f5",
            "--xy-controls-button-color": "#3f3f46",
            "--xy-controls-button-border-color": "#e4e4e7",
            "--xy-minimap-background-color": "#ffffff",
            "--xy-attribution-background-color": "transparent",
          },
    [isDark],
  );

  useEffect(() => {
    setEdges((eds) => eds.map((edge) => buildStyledEdge(edge, isDark)));
  }, [isDark, setEdges]);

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
        const hydratedEdges = (data.edges || []).map((e) =>
          dbEdgeToFlowEdge(e, isDark),
        );

        setNodes(hydratedNodes);
        setEdges(hydratedEdges);
        setHasUnsavedChanges(false);

        if (hydratedNodes.length > 0) {
          setTimeout(() => fitView({ padding: 0.22 }), 60);
        }
      } catch (err) {
        setLoadError(err.message || "Unable to load workflow.");
      } finally {
        setLoadingWorkflow(false);
      }
    }

    fetchWorkflowData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, setNodes, setEdges, fitView]);

  const onNodesChange = useCallback(
    (changes) => {
      onNodesChangeBase(changes);
      const isMutation = changes.some(
        (c) => c.type === "position" || c.type === "remove",
      );
      if (isMutation) {
        setHasUnsavedChanges(true);
      }
    },
    [onNodesChangeBase],
  );

  const onEdgesChange = useCallback(
    (changes) => {
      onEdgesChangeBase(changes);
      if (changes.some((c) => c.type === "remove")) {
        setHasUnsavedChanges(true);
      }
    },
    [onEdgesChangeBase],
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
        setValidationErrors([
          "Trigger nodes cannot receive incoming connections.",
        ]);
        return;
      }

      const duplicate = edges.some(
        (e) => e.source === params.source && e.target === params.target,
      );
      if (duplicate) {
        setValidationErrors([
          "A connection between these two nodes already exists.",
        ]);
        return;
      }

      if (wouldCreateCycle(nodes, edges, params)) {
        setValidationErrors([
          "Cyclic connections are not allowed (loops are rejected).",
        ]);
        return;
      }

      setEdges((eds) => addEdge(buildStyledEdge(params, isDark), eds));
      setHasUnsavedChanges(true);
    },
    [nodes, edges, setEdges, isDark],
  );

  const handleDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  const handleDrop = useCallback(
    (event) => {
      event.preventDefault();
      const subtype = event.dataTransfer.getData(
        "application/orqiva-node-subtype",
      );
      const template = getNodeTemplate(subtype);
      if (!template) return;

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      const newNode = createFlowNodeFromTemplate(template, position);
      setNodes((nds) => [...nds, newNode]);
      setSelectedNodeId(newNode.id);
      setHasUnsavedChanges(true);
    },
    [screenToFlowPosition, setNodes],
  );

  const handleAddNodeClick = useCallback(
    (subtype) => {
      const template = getNodeTemplate(subtype);
      if (!template) return;

      const offset = nodes.length * 48;
      const newNode = createFlowNodeFromTemplate(template, {
        x: 160 + offset,
        y: 140 + (nodes.length % 4) * 56,
      });

      setNodes((nds) => [...nds, newNode]);
      setSelectedNodeId(newNode.id);
      setHasUnsavedChanges(true);
    },
    [nodes.length, setNodes],
  );

  const handleSaveNodeConfig = useCallback(
    (nodeId, updatedData) => {
      setNodes((nds) =>
        nds.map((node) =>
          node.id === nodeId ? { ...node, data: updatedData } : node,
        ),
      );
      setValidationErrors([]);
      setHasUnsavedChanges(true);
    },
    [setNodes],
  );

  const handleDeleteNode = useCallback(
    (nodeId) => {
      setNodes((nds) => nds.filter((n) => n.id !== nodeId));
      setEdges((eds) =>
        eds.filter((e) => e.source !== nodeId && e.target !== nodeId),
      );
      setSelectedNodeId(null);
      setHasUnsavedChanges(true);
    },
    [setNodes, setEdges],
  );

  const handleValidateWorkflow = useCallback(() => {
    const errors = validateWorkflowGraph({
      name: workflowName,
      nodes,
      edges,
    });

    if (errors.length > 0) {
      setValidationErrors(errors);
      setStatusBanner("");
    } else {
      setValidationErrors([]);
      setStatusBanner("Workflow validation passed.");
    }
  }, [workflowName, nodes, edges]);

  const handleSaveWorkflow = useCallback(async () => {
    setStatusBanner("");
    const errors = validateWorkflowGraph({
      name: workflowName,
      nodes,
      edges,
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
          position_y: Math.round(n.position.y),
        })),
        edges: edges.map((e) => ({
          source: e.source,
          target: e.target,
          source_handle: e.sourceHandle || null,
        })),
      };

      const data = await updateWorkflow(id, payload);

      setWorkflowName(data.workflow.name);
      setWorkflowDescription(data.workflow.description || "");
      setWorkflowStatus(data.workflow.status);
      setNodes((data.nodes || []).map(dbNodeToFlowNode));
      setEdges((data.edges || []).map((e) => dbEdgeToFlowEdge(e, isDark)));
      setSelectedNodeId(null);
      setHasUnsavedChanges(false);
      setStatusBanner("Workflow saved.");
    } catch (err) {
      setValidationErrors([err.message || "Failed to save workflow."]);
    } finally {
      setSaving(false);
    }
  }, [
    id,
    workflowName,
    workflowDescription,
    nodes,
    edges,
    setNodes,
    setEdges,
    isDark,
  ]);

  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (!saving) {
          handleSaveWorkflow();
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleSaveWorkflow, saving]);

  const handleToggleActive = useCallback(async () => {
    if (hasUnsavedChanges) {
      setValidationErrors([
        "You have unsaved changes. Save the workflow before changing its status.",
      ]);
      return;
    }

    setValidationErrors([]);
    setStatusBanner("");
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

  const executeWithPayload = useCallback(
    async (parsedPayload) => {
      if (hasUnsavedChanges) {
        setValidationErrors([
          "You have unsaved changes. Save the workflow before running.",
        ]);
        setRunModalOpen(false);
        return;
      }

      stopPolling();
      setValidationErrors([]);
      setStatusBanner("");
      setRunning(true);
      lastPayloadRef.current = parsedPayload;

      try {
        const data = await runWorkflow(id, parsedPayload);
        setRunModalOpen(false);

        const runObj = data.run || null;
        const runId = runObj?.run_id || null;
        const logs = Array.isArray(data.logs) ? data.logs : [];

        setLastRunId(runId);
        setDrawerRun(runObj);
        setDrawerLogs(logs);
        setSelectedStepIdx(0);
        setDrawerOpen(true);

        if (
          runId &&
          (data.queued ||
            runObj?.status === "queued" ||
            runObj?.status === "running")
        ) {
          setStatusBanner(`Run #${runId} queued — streaming output below.`);
          pollRunUntilDone(runId, 0);
        } else {
          setStatusBanner(
            `Run #${runId} ${runObj?.status || "completed"} (${logs.length} steps).`,
          );
        }
      } catch (err) {
        setValidationErrors([err.message || "Failed to execute workflow."]);
      } finally {
        setRunning(false);
      }
    },
    [id, hasUnsavedChanges, stopPolling, pollRunUntilDone],
  );

  const handleRunWorkflow = useCallback(
    async (e) => {
      if (e) e.preventDefault();

      let parsedPayload = {};
      try {
        parsedPayload = testPayloadText.trim()
          ? JSON.parse(testPayloadText)
          : {};
      } catch {
        setValidationErrors(["Test payload must be valid JSON."]);
        return;
      }

      await executeWithPayload(parsedPayload);
    },
    [testPayloadText, executeWithPayload],
  );

  if (loadingWorkflow) {
    return (
      <div className="flex h-screen flex-col items-center justify-center gap-3 bg-zinc-50 text-sm text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-300 border-t-blue-600 dark:border-zinc-700 dark:border-t-blue-500" />
        <span>Loading workflow canvas…</span>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-zinc-50 px-6 text-center text-zinc-900 dark:bg-zinc-950 dark:text-white">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/10 text-red-600 dark:text-red-400">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold tracking-tight">
          Unable to open workflow
        </h2>
        <p className="mt-1.5 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
          {loadError}
        </p>
        <button
          type="button"
          onClick={() => navigate("/workflows")}
          className="orq-press mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-500"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Workflows
        </button>
      </div>
    );
  }

  const titleSize = Math.max(
    12,
    Math.min(30, (workflowName || "Untitled workflow").length + 1),
  );

  const toastMotionClass = toastVisible
    ? "translate-y-0 scale-100 opacity-100"
    : "-translate-y-3 scale-95 opacity-0 pointer-events-none";

  const activeLog = drawerLogs[selectedStepIdx] || drawerLogs[0] || null;
  const drawerDuration = formatDuration(
    drawerRun?.started_at,
    drawerRun?.completed_at,
  );

  return (
    <div className="flex h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      {/* Precision Top Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 bg-white px-4 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate("/workflows")}
            className="orq-press inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Workflows</span>
          </button>

          <div className="h-4 w-px shrink-0 bg-zinc-200 dark:bg-zinc-800" />

          <input
            type="text"
            size={titleSize}
            value={workflowName}
            onChange={(e) => {
              setWorkflowName(e.target.value);
              setHasUnsavedChanges(true);
            }}
            placeholder="Untitled workflow"
            className="min-w-[110px] max-w-[260px] rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm font-semibold tracking-tight text-zinc-900 transition hover:border-zinc-200 hover:bg-zinc-50 focus:border-blue-500 focus:bg-white focus:outline-none dark:text-white dark:hover:border-zinc-800 dark:hover:bg-zinc-900 dark:focus:border-blue-500 dark:focus:bg-zinc-900"
          />

          <span
            className={`hidden shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize sm:inline-flex ${
              STATUS_BADGE_STYLES[workflowStatus] || STATUS_BADGE_STYLES.draft
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                workflowStatus === "active"
                  ? "bg-emerald-500"
                  : workflowStatus === "draft"
                    ? "bg-amber-500"
                    : "bg-zinc-400"
              }`}
            />
            {workflowStatus}
          </span>

          {hasUnsavedChanges && (
            <span className="hidden shrink-0 items-center gap-1 rounded-md bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400 lg:inline-flex">
              Unsaved
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-800 dark:bg-zinc-900 md:flex">
            <button
              type="button"
              onClick={() => fitView({ padding: 0.22 })}
              title="Fit workflow to screen"
              className="orq-press inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-zinc-600 hover:bg-white hover:text-zinc-900 hover:shadow-xs dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <Maximize2 className="h-3.5 w-3.5" />
              Fit
            </button>
            <button
              type="button"
              onClick={handleValidateWorkflow}
              title="Validate graph connections"
              className="orq-press inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-zinc-600 hover:bg-white hover:text-zinc-900 hover:shadow-xs dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              Validate
            </button>
          </div>

          <ThemeToggle />

          <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-800" />

          <button
            type="button"
            disabled={togglingStatus || saving}
            onClick={handleToggleActive}
            className={`orq-press inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-medium disabled:opacity-50 ${
              workflowStatus === "active"
                ? "border-amber-500/30 bg-amber-500/10 text-amber-700 hover:bg-amber-500/15 dark:text-amber-400"
                : "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 dark:text-emerald-400"
            }`}
          >
            {workflowStatus === "active" ? (
              <>
                <PowerOff className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Deactivate</span>
              </>
            ) : (
              <>
                <Power className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Activate</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={running || saving}
            onClick={() => setRunModalOpen(true)}
            className="orq-press inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white shadow-xs hover:bg-emerald-500 disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            {running ? "Running…" : "Run"}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={handleSaveWorkflow}
            className="orq-press inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-blue-500 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving…" : "Save"}
          </button>
        </div>
      </header>

      {/* Main 3-Pane Workspace */}
      <div className="flex min-h-0 flex-1">
        <NodeLibrarySidebar onAddNodeClick={handleAddNodeClick} />

        {/* Center Canvas + Slide-Up Run Output Drawer */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            ref={reactFlowWrapper}
            className="relative min-h-0 flex-1 bg-zinc-100 dark:bg-zinc-950"
            onDragOver={handleDragOver}
            onDrop={handleDrop}
          >
            {/* Animated Auto-Dismiss Validation Error Toast */}
            {validationErrors.length > 0 && (
              <div
                onMouseEnter={() => setToastHovered(true)}
                onMouseLeave={() => setToastHovered(false)}
                className={`absolute top-4 left-1/2 z-20 flex w-[92%] max-w-lg -translate-x-1/2 items-start justify-between gap-3 rounded-xl border border-red-500/30 bg-white/95 px-4 py-3 text-xs text-red-700 shadow-lg backdrop-blur transition-all duration-200 ease-out dark:bg-zinc-900/95 dark:text-red-300 ${toastMotionClass}`}
              >
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <ul className="space-y-1">
                    {validationErrors.map((err) => (
                      <li key={err} className="leading-snug">
                        {err}
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={dismissToast}
                  className="cursor-pointer rounded p-0.5 text-red-500 transition hover:bg-red-500/10"
                  aria-label="Dismiss errors"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Animated Auto-Dismiss Success Toast */}
            {statusBanner && validationErrors.length === 0 && (
              <div
                onMouseEnter={() => setToastHovered(true)}
                onMouseLeave={() => setToastHovered(false)}
                className={`absolute top-4 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-emerald-500/30 bg-white/95 px-4 py-2.5 text-xs font-medium text-emerald-700 shadow-lg backdrop-blur transition-all duration-200 ease-out dark:bg-zinc-900/95 dark:text-emerald-300 ${toastMotionClass}`}
              >
                <CheckCircle2 className="orq-success-pop h-4 w-4 shrink-0 text-emerald-500" />
                <span>{statusBanner}</span>
                {lastRunId && !drawerOpen && (
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="cursor-pointer rounded-md bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-700 transition hover:bg-emerald-500/25 dark:text-emerald-200"
                  >
                    Open Output
                  </button>
                )}
                <button
                  type="button"
                  onClick={dismissToast}
                  className="cursor-pointer rounded p-0.5 text-emerald-600 transition hover:bg-emerald-500/10 dark:text-emerald-400"
                  aria-label="Dismiss notification"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Empty Canvas Starter Overlay */}
            {nodes.length === 0 && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
                <div className="orq-modal-in pointer-events-auto max-w-sm rounded-2xl border border-zinc-200 bg-white p-6 text-center shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                    <GitBranch className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-zinc-900 dark:text-white">
                    Start building your workflow
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    Drag any node from the left palette onto the canvas, or drop
                    in a starter trigger right away.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleAddNodeClick("manual_trigger")}
                    className="orq-press mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Manual Trigger
                  </button>
                </div>
              </div>
            )}

            {/* Bottom Canvas Pill (Stats + Re-open Output Drawer) */}
            <div className="pointer-events-none absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-2 md:flex">
              <div className="flex items-center gap-2 rounded-full border border-zinc-200 bg-white/95 px-3.5 py-1.5 text-[11px] font-medium text-zinc-500 shadow-xs backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-400">
                <span>
                  {nodes.length} {nodes.length === 1 ? "node" : "nodes"}
                </span>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <span>
                  {edges.length}{" "}
                  {edges.length === 1 ? "connection" : "connections"}
                </span>
                <span className="text-zinc-300 dark:text-zinc-700">·</span>
                <span className="font-mono text-[10px]">Ctrl+S to save</span>
              </div>

              {lastRunId && !drawerOpen && (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="orq-press pointer-events-auto inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-zinc-200 bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-zinc-800 shadow-xs backdrop-blur hover:border-blue-500/40 hover:text-blue-600 dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-200 dark:hover:text-blue-400"
                >
                  <Terminal className="h-3 w-3" />
                  Run #{lastRunId} Output
                </button>
              )}
            </div>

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
              colorMode={isDark ? "dark" : "light"}
              style={reactFlowStyle}
              fitView
            >
              <Background
                variant={BackgroundVariant.Dots}
                color={isDark ? "#27272a" : "#d4d4d8"}
                gap={20}
                size={1.25}
              />
              <Controls className="!overflow-hidden !rounded-xl !border !border-zinc-200 !shadow-sm dark:!border-zinc-800" />
              {nodes.length > 0 && (
                <WorkflowMiniMap nodes={nodes} edges={edges} isDark={isDark} />
              )}
            </ReactFlow>
          </div>

          {/* Slide-Up In-Editor Live Run Output Drawer */}
          {drawerOpen && drawerRun && (
            <section
              className={`orq-drawer-up flex shrink-0 flex-col border-t border-zinc-200 bg-white transition-[height] duration-200 dark:border-zinc-800 dark:bg-zinc-950 ${
                drawerExpanded ? "h-80" : "h-56"
              }`}
            >
              {/* Drawer Header */}
              <div className="flex h-10 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-4 dark:border-zinc-800">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Terminal className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Run #{drawerRun.run_id}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${
                      RUN_STATUS_STYLES[drawerRun.status] ||
                      RUN_STATUS_STYLES.queued
                    }`}
                  >
                    {pollingRun ||
                    drawerRun.status === "running" ||
                    drawerRun.status === "queued" ? (
                      <Loader2 className="h-2.5 w-2.5 animate-spin" />
                    ) : drawerRun.status === "failed" ? (
                      <AlertCircle className="h-2.5 w-2.5" />
                    ) : (
                      <CheckCircle2 className="orq-success-pop h-2.5 w-2.5" />
                    )}
                    {drawerRun.status}
                  </span>

                  <span className="hidden font-mono text-[11px] text-zinc-500 dark:text-zinc-400 sm:inline">
                    {drawerLogs.length}{" "}
                    {drawerLogs.length === 1 ? "step" : "steps"}
                    {drawerDuration ? ` · ${drawerDuration}` : ""}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={running}
                    onClick={() => executeWithPayload(lastPayloadRef.current)}
                    title="Re-run with the same payload"
                    className="orq-press inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-zinc-200 bg-zinc-50 px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Re-run
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      navigate(`/executions?runId=${drawerRun.run_id}`)
                    }
                    className="orq-press inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-zinc-200 bg-white px-2 text-[11px] font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <ExternalLink className="h-3 w-3" />
                    Full Logs
                  </button>

                  <button
                    type="button"
                    onClick={() => setDrawerExpanded((p) => !p)}
                    aria-label={
                      drawerExpanded ? "Collapse output" : "Expand output"
                    }
                    className="orq-press inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
                  >
                    {drawerExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5" />
                    ) : (
                      <ChevronUp className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setDrawerOpen(false)}
                    aria-label="Close output drawer"
                    className="orq-press inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Drawer Body: Steps List + Selected Step JSON */}
              <div className="grid min-h-0 flex-1 grid-cols-12">
                {/* Left: Executed Steps */}
                <div className="col-span-5 space-y-1.5 overflow-y-auto border-r border-zinc-200 p-2.5 dark:border-zinc-800">
                  {drawerLogs.length === 0 ? (
                    pollingRun ? (
                      <div className="space-y-2 p-1">
                        <div className="orq-shimmer h-9 rounded-lg" />
                        <div className="orq-shimmer h-9 rounded-lg" />
                      </div>
                    ) : (
                      <p className="p-3 text-xs text-zinc-500 dark:text-zinc-400">
                        No step logs recorded for this run yet.
                      </p>
                    )
                  ) : (
                    drawerLogs.map((log, idx) => {
                      const isFailed = log.status === "failed";
                      const isSelected = idx === selectedStepIdx;
                      const stepName =
                        log.output?.node_name || `Step ${idx + 1}`;
                      const subtype = log.output?.subtype || "node";

                      return (
                        <button
                          key={log.log_id || idx}
                          type="button"
                          style={{ "--stagger-i": idx }}
                          onClick={() => setSelectedStepIdx(idx)}
                          className={`orq-stagger orq-press flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs ${
                            isSelected
                              ? "border-blue-500/50 bg-blue-500/[0.07] text-zinc-950 dark:bg-blue-500/15 dark:text-white"
                              : "border-transparent bg-zinc-50/70 text-zinc-700 hover:border-zinc-200 hover:bg-zinc-100/70 dark:bg-zinc-900/60 dark:text-zinc-300 dark:hover:border-zinc-800 dark:hover:bg-zinc-900"
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            {isFailed ? (
                              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-red-500" />
                            ) : (
                              <CheckCircle2 className="orq-success-pop h-3.5 w-3.5 shrink-0 text-emerald-500" />
                            )}
                            <span className="truncate font-medium">
                              {idx + 1}. {stepName}
                            </span>
                          </div>
                          <span className="shrink-0 rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-[9px] uppercase text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                            {subtype.replace(/_/g, " ")}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Right: Step Result / Error */}
                <div className="col-span-7 overflow-y-auto bg-zinc-50/60 p-3 dark:bg-zinc-900/40">
                  {activeLog ? (
                    <div className="space-y-2">
                      {activeLog.error_message && (
                        <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-xs text-red-600 dark:text-red-400">
                          {activeLog.error_message}
                        </div>
                      )}
                      <pre className="overflow-auto rounded-lg border border-zinc-200 bg-white p-3 font-mono text-[11px] leading-relaxed text-zinc-800 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-200">
                        {JSON.stringify(
                          activeLog.output?.result ?? activeLog.output ?? {},
                          null,
                          2,
                        )}
                      </pre>
                    </div>
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-zinc-400 dark:text-zinc-500">
                      {pollingRun
                        ? "Waiting for worker step output…"
                        : "Select a step on the left to inspect its output."}
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>

        <NodeConfigPanel
          workflowId={id}
          selectedNode={selectedNode}
          onSaveConfig={handleSaveNodeConfig}
          onDeleteNode={handleDeleteNode}
        />
      </div>

      {/* Test Run Payload Modal */}
      {runModalOpen && (
        <div
          className="orq-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4 backdrop-blur-xs"
          onClick={() => setRunModalOpen(false)}
        >
          <div
            className="orq-modal-in w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold tracking-tight text-zinc-900 dark:text-white">
                  Run Workflow
                </h3>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Pass a test JSON payload to evaluate conditions and{" "}
                  <code className="rounded bg-zinc-100 px-1 py-0.5 font-mono text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {"{{payload.*}}"}
                  </code>{" "}
                  variables.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRunModalOpen(false)}
                className="orq-press cursor-pointer rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {PAYLOAD_PRESETS.map((preset) => {
                const presetJson = JSON.stringify(preset.value, null, 2);
                const isActive = testPayloadText.trim() === presetJson.trim();

                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setTestPayloadText(presetJson)}
                    className={`orq-press cursor-pointer rounded-md border px-2.5 py-1 text-[11px] font-medium ${
                      isActive
                        ? "border-blue-500/50 bg-blue-500/10 text-blue-700 dark:border-blue-500/50 dark:bg-blue-500/15 dark:text-blue-300"
                        : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:border-zinc-300 hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleRunWorkflow} className="mt-3 space-y-4">
              <textarea
                rows={7}
                value={testPayloadText}
                onChange={(e) => setTestPayloadText(e.target.value)}
                spellCheck={false}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 font-mono text-xs text-zinc-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 dark:focus:border-blue-500 dark:focus:bg-zinc-950"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRunModalOpen(false)}
                  className="orq-press cursor-pointer rounded-lg border border-zinc-200 px-3.5 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={running}
                  className="orq-press inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {running ? "Running…" : "Execute Run"}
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

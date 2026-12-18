import { useMemo, useRef } from "react";
import { Panel, useReactFlow, useViewport } from "@xyflow/react";

const DEFAULT_NODE_WIDTH = 272;
const DEFAULT_NODE_HEIGHT = 135;

function getNodeColor(node) {
    if (node.data?.node_type === "trigger") return "#10b981";
    if (node.data?.node_type === "condition") return "#f59e0b";
    if (node.data?.subtype === "ai_prompt" || node.data?.subtype === "ai_action") {
        return "#8b5cf6";
    }
    return "#3b82f6";
}

function getEdgeColor(edge, isDark) {
    if (edge.sourceHandle === "true") return "#10b981";
    if (edge.sourceHandle === "false") return "#f43f5e";
    return isDark ? "#60a5fa" : "#3b82f6";
}

function WorkflowMiniMap({ nodes, edges, isDark }) {
    const svgRef = useRef(null);
    const { setCenter } = useReactFlow();
    const viewport = useViewport();

    const layout = useMemo(() => {
        if (!nodes || nodes.length === 0) return null;

        const nodeMap = new Map();
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;

        for (const node of nodes) {
            const x = node.position?.x ?? 0;
            const y = node.position?.y ?? 0;
            const w = node.measured?.width || DEFAULT_NODE_WIDTH;
            const h = node.measured?.height || DEFAULT_NODE_HEIGHT;

            nodeMap.set(node.id, { node, x, y, w, h });

            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x + w > maxX) maxX = x + w;
            if (y + h > maxY) maxY = y + h;
        }

        const pad = 110;
        const viewX = minX - pad;
        const viewY = minY - pad;
        const viewW = Math.max(400, maxX - minX + pad * 2);
        const viewH = Math.max(240, maxY - minY + pad * 2);
        const strokeWidth = Math.max(8, viewW * 0.0085);

        const edgePaths = (edges || [])
            .map((edge) => {
                const src = nodeMap.get(edge.source);
                const tgt = nodeMap.get(edge.target);
                if (!src || !tgt) return null;

                const sx = src.x + src.w;
                const sy =
                    edge.sourceHandle === "true"
                        ? src.y + src.h * 0.72
                        : edge.sourceHandle === "false"
                            ? src.y + src.h * 0.88
                            : src.y + src.h * 0.5;

                const tx = tgt.x;
                const ty = tgt.y + tgt.h * 0.5;
                const dx = Math.max(60, Math.abs(tx - sx) * 0.5);

                return {
                    id: edge.id,
                    d: `M ${sx} ${sy} C ${sx + dx} ${sy}, ${tx - dx} ${ty}, ${tx} ${ty}`,
                    color: getEdgeColor(edge, isDark)
                };
            })
            .filter(Boolean);

        return {
            items: Array.from(nodeMap.values()),
            edgePaths,
            viewBox: `${viewX} ${viewY} ${viewW} ${viewH}`,
            strokeWidth
        };
    }, [nodes, edges, isDark]);

    if (!layout) return null;

    function handleMapClick(event) {
        const svg = svgRef.current;
        if (!svg) return;
        const ctm = svg.getScreenCTM();
        if (!ctm) return;

        const pt = svg.createSVGPoint();
        pt.x = event.clientX;
        pt.y = event.clientY;
        const flowPoint = pt.matrixTransform(ctm.inverse());

        setCenter(flowPoint.x, flowPoint.y, {
            zoom: viewport.zoom || 1,
            duration: 240
        });
    }

    return (
        <Panel position="bottom-right" className="!m-3">
            <div
                className="overflow-hidden rounded-xl border border-zinc-200 bg-white/95 p-1.5 shadow-sm backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95"
                title="Click to pan canvas"
            >
                <svg
                    ref={svgRef}
                    viewBox={layout.viewBox}
                    onClick={handleMapClick}
                    className="h-[104px] w-[168px] cursor-pointer"
                    preserveAspectRatio="xMidYMid meet"
                >
                    {/* Curved connection edges */}
                    {layout.edgePaths.map((edge) => (
                        <path
                            key={edge.id}
                            d={edge.d}
                            fill="none"
                            stroke={edge.color}
                            strokeWidth={layout.strokeWidth}
                            strokeLinecap="round"
                            opacity={0.9}
                        />
                    ))}

                    {/* Colored node rectangles */}
                    {layout.items.map(({ node, x, y, w, h }) => (
                        <rect
                            key={node.id}
                            x={x}
                            y={y}
                            width={w}
                            height={h}
                            rx={22}
                            ry={22}
                            fill={getNodeColor(node)}
                            opacity={0.95}
                        />
                    ))}
                </svg>
            </div>
        </Panel>
    );
}

export default WorkflowMiniMap;

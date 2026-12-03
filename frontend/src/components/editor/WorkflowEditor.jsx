import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import { Sparkles, Workflow } from 'lucide-react';
import AgentNode from '../nodes/AgentNode';
import ControlNode from '../nodes/ControlNode';
import InputNode from '../nodes/InputNode';
import OutputNode from '../nodes/OutputNode';
import ToolNode from '../nodes/ToolNode';
import { useWorkflowStore } from '../../store/workflowStore';
import { validateConnection } from '../../utils/graphValidation';
import BottomPanel from './BottomPanel';
import EditorToolbar from './EditorToolbar';
import NodeConfigPanel from './NodeConfigPanel';
import NodeSidebar from './NodeSidebar';

const NODE_TYPES = {
  agentNode: AgentNode,
  toolNode: ToolNode,
  controlNode: ControlNode,
  inputNode: InputNode,
  outputNode: OutputNode,
};

function ConfirmNewModal({ open, onCancel, onConfirm }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-slate-800 bg-slate-900 p-5 shadow-2xl">
        <h3 className="text-sm font-semibold text-slate-100">
          Clear current workflow?
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          You have unsaved changes or existing nodes on the canvas. Starting a new
          workflow will clear the current canvas and local draft.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-md border border-rose-500/40 bg-rose-500/20 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/30"
          >
            Clear &amp; Start New
          </button>
        </div>
      </div>
    </div>
  );
}

function WorkflowCanvasInner({
  activeView,
  onChangeView,
  backendHealth,
  backendError,
}) {
  const reactFlowWrapper = useRef(null);
  const { screenToFlowPosition, zoomIn, zoomOut, fitView } = useReactFlow();

  const [bottomTab, setBottomTab] = useState('validation');
  const [bottomCollapsed, setBottomCollapsed] = useState(false);
  const [confirmNewOpen, setConfirmNewOpen] = useState(false);

  const nodes = useWorkflowStore((s) => s.nodes);
  const edges = useWorkflowStore((s) => s.edges);
  const workflowName = useWorkflowStore((s) => s.workflowName);
  const workflowMetadata = useWorkflowStore((s) => s.workflowMetadata);
  const undoHistory = useWorkflowStore((s) => s.undoHistory);
  const redoHistory = useWorkflowStore((s) => s.redoHistory);

  const onNodesChange = useWorkflowStore((s) => s.onNodesChange);
  const onEdgesChange = useWorkflowStore((s) => s.onEdgesChange);
  const addNode = useWorkflowStore((s) => s.addNode);
  const addEdge = useWorkflowStore((s) => s.addEdge);
  const selectNode = useWorkflowStore((s) => s.selectNode);
  const pushHistorySnapshot = useWorkflowStore((s) => s.pushHistorySnapshot);
  const updateWorkflowName = useWorkflowStore((s) => s.updateWorkflowName);
  const undo = useWorkflowStore((s) => s.undo);
  const redo = useWorkflowStore((s) => s.redo);
  const clearWorkflow = useWorkflowStore((s) => s.clearWorkflow);
  const saveDraft = useWorkflowStore((s) => s.saveDraft);
  const loadSampleWorkflow = useWorkflowStore((s) => s.loadSampleWorkflow);
  const runValidation = useWorkflowStore((s) => s.runValidation);

  // Keyboard shortcuts: Ctrl+Z / Ctrl+Y / Ctrl+S
  useEffect(() => {
    const onKeyDown = (event) => {
      const targetTag = event.target?.tagName?.toLowerCase();
      const isTyping =
        targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select';

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveDraft();
        return;
      }

      if (isTyping) return;

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault();
        if (event.shiftKey) {
          redo();
        } else {
          undo();
        }
      } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
        event.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, saveDraft]);

  const handleDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const handleDrop = useCallback(
    (event) => {
      event.preventDefault();
      const subtype = event.dataTransfer.getData('application/adk-node-subtype');
      if (!subtype) return;

      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });

      addNode(subtype, position);
    },
    [screenToFlowPosition, addNode]
  );

  const handleQuickAddNode = useCallback(
    (subtype) => {
      const offset = (nodes.length % 6) * 32;
      const position = { x: 180 + offset, y: 120 + offset };
      addNode(subtype, position);
    },
    [nodes.length, addNode]
  );

  const isValidConnection = useCallback(
    (connection) => validateConnection(connection, nodes, edges).valid,
    [nodes, edges]
  );

  const handleConnect = useCallback(
    (connection) => {
      const ok = addEdge(connection);
      if (!ok) {
        setBottomTab('console');
        setBottomCollapsed(false);
      }
    },
    [addEdge]
  );

  const handleNewWorkflowClick = () => {
    if (workflowMetadata.isDirty || nodes.length > 0) {
      setConfirmNewOpen(true);
    } else {
      clearWorkflow();
    }
  };

  const handleLoadSampleClick = () => {
    loadSampleWorkflow();
    setTimeout(() => {
      fitView({ padding: 0.2, duration: 300 });
    }, 50);
  };

  const handleValidateClick = () => {
    runValidation();
    setBottomTab('validation');
    setBottomCollapsed(false);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      <EditorToolbar
        activeView={activeView}
        onChangeView={onChangeView}
        workflowName={workflowName}
        onChangeWorkflowName={updateWorkflowName}
        isDirty={workflowMetadata.isDirty}
        lastSavedAt={workflowMetadata.lastSavedAt}
        canUndo={undoHistory.length > 0}
        canRedo={redoHistory.length > 0}
        onNewWorkflow={handleNewWorkflowClick}
        onLoadSample={handleLoadSampleClick}
        onSaveDraft={saveDraft}
        onUndo={undo}
        onRedo={redo}
        onZoomIn={() => zoomIn({ duration: 200 })}
        onZoomOut={() => zoomOut({ duration: 200 })}
        onFitView={() => fitView({ padding: 0.2, duration: 300 })}
        onValidate={handleValidateClick}
        backendHealth={backendHealth}
        backendError={backendError}
      />

      <div className="flex min-h-0 flex-1">
        <NodeSidebar onQuickAddNode={handleQuickAddNode} />

        <div className="flex min-w-0 flex-1 flex-col">
          <div ref={reactFlowWrapper} className="relative min-h-0 flex-1 bg-slate-950">
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={NODE_TYPES}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={handleConnect}
              isValidConnection={isValidConnection}
              onNodeDragStart={() => pushHistorySnapshot()}
              onNodeClick={(_, node) => selectNode(node.id)}
              onPaneClick={() => selectNode(null)}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              deleteKeyCode={['Delete', 'Backspace']}
              fitView
              forceColorMode="dark"
              proOptions={{ hideAttribution: true }}
            >
              <Background
                variant={BackgroundVariant.Dots}
                gap={20}
                size={1.2}
                color="#334155"
              />
              <Controls className="!border-slate-800 !bg-slate-900" />
              <MiniMap
                pannable
                zoomable
                nodeStrokeColor="#475569"
                nodeColor="#1e293b"
                maskColor="rgba(2, 6, 23, 0.72)"
                className="!border !border-slate-800 !bg-slate-900"
              />
            </ReactFlow>

            {nodes.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                <div className="pointer-events-none max-w-md rounded-xl border border-slate-800 bg-slate-900/90 p-6 text-center shadow-xl backdrop-blur">
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-400">
                    <Workflow className="h-5 w-5" />
                  </div>
                  <h2 className="mt-3 text-sm font-semibold text-slate-100">
                    Design Your Multi-Agent Workflow
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    Drag Agent, Tool, Control, or Data nodes from the left palette onto
                    this canvas, connect their ports, and configure properties on the
                    right.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleLoadSampleClick}
                      className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 transition hover:bg-indigo-500/25"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Load Sample Workflow
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <BottomPanel
            activeTab={bottomTab}
            onChangeTab={setBottomTab}
            collapsed={bottomCollapsed}
            onToggleCollapse={() => setBottomCollapsed((c) => !c)}
          />
        </div>

        <NodeConfigPanel />
      </div>

      <ConfirmNewModal
        open={confirmNewOpen}
        onCancel={() => setConfirmNewOpen(false)}
        onConfirm={() => {
          clearWorkflow();
          setConfirmNewOpen(false);
        }}
      />
    </div>
  );
}

export default function WorkflowEditor(props) {
  return (
    <ReactFlowProvider>
      <WorkflowCanvasInner {...props} />
    </ReactFlowProvider>
  );
}

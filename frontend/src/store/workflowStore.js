import { addEdge as rfAddEdge } from '@xyflow/react';
import { create } from 'zustand';
import {
  createNodeFromSubtype,
  createSampleWorkflow,
  generateUniqueNodeId,
} from '../utils/nodeFactory.js';
import { validateConnection, validateWorkflowGraph } from '../utils/graphValidation.js';

export const DRAFT_STORAGE_KEY = 'adk_studio_workflow_draft_v1';
const MAX_HISTORY = 50;

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function createSnapshot(state) {
  return {
    nodes: deepClone(state.nodes),
    edges: deepClone(state.edges),
    workflowName: state.workflowName,
  };
}

function pushUndo(state) {
  const next = [...state.undoHistory, createSnapshot(state)];
  if (next.length > MAX_HISTORY) {
    return next.slice(next.length - MAX_HISTORY);
  }
  return next;
}

function createLogEntry(level, message) {
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    level,
    message,
  };
}

function createInitialMetadata() {
  const now = new Date().toISOString();
  return {
    id: `wf_${Date.now().toString(36)}`,
    schemaVersion: '1.0.0',
    createdAt: now,
    updatedAt: now,
    lastSavedAt: null,
    isDirty: false,
    source: 'visual',
  };
}

function loadSavedDraftFromStorage() {
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.nodes) || !Array.isArray(parsed.edges)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function resolveSelectedNode(nodes, selectedNodeId) {
  if (!selectedNodeId) return null;
  return nodes.find((n) => n.id === selectedNodeId) || null;
}

const initialDraft = typeof window !== 'undefined' ? loadSavedDraftFromStorage() : null;
const initialNodes = initialDraft?.nodes || [];
const initialEdges = initialDraft?.edges || [];
const initialName = initialDraft?.workflowName || 'Untitled Workflow';
const initialMetadata = initialDraft?.workflowMetadata
  ? { ...createInitialMetadata(), ...initialDraft.workflowMetadata, isDirty: false }
  : createInitialMetadata();

const initialLogs = [
  createLogEntry(
    'info',
    initialDraft
      ? `Restored saved draft "${initialName}" (${initialNodes.length} nodes, ${initialEdges.length} edges).`
      : 'ADK Studio Phase 2 Visual Editor ready. Drag nodes from the sidebar or load the sample workflow.'
  ),
];

export const useWorkflowStore = create((set, get) => ({
  nodes: initialNodes,
  edges: initialEdges,
  selectedNodeId: null,
  selectedNode: null,
  workflowName: initialName,
  workflowMetadata: initialMetadata,
  undoHistory: [],
  redoHistory: [],
  validationResults: null,
  consoleLogs: initialLogs,

  logConsole: (level, message) =>
    set((state) => ({
      consoleLogs: [...state.consoleLogs.slice(-99), createLogEntry(level, message)],
    })),

  clearConsole: () =>
    set({
      consoleLogs: [createLogEntry('info', 'Console cleared.')],
    }),

  pushHistorySnapshot: () =>
    set((state) => ({
      undoHistory: pushUndo(state),
      redoHistory: [],
    })),

  onNodesChange: (changes) =>
    set((state) => {
      const removals = changes.getByType('remove');
      const selections = changes.getByType('select');
      const positionChanges = changes.getByType('position');

      const undoHistory = removals.length > 0 ? pushUndo(state) : state.undoHistory;
      const redoHistory = removals.length > 0 ? [] : state.redoHistory;

      const nextNodes = changes.applyTo(state.nodes);

      let nextSelectedId = state.selectedNodeId;
      if (selections.length > 0) {
        const latestSelected = [...selections].reverse().find((c) => c.selected);
        if (latestSelected) {
          nextSelectedId = latestSelected.id;
        } else if (
          nextSelectedId &&
          selections.some((c) => c.id === nextSelectedId && !c.selected)
        ) {
          nextSelectedId = null;
        }
      }

      if (nextSelectedId && !nextNodes.some((n) => n.id === nextSelectedId)) {
        nextSelectedId = null;
      }

      const mutatedGeometryOrRemoval = removals.length > 0 || positionChanges.length > 0;
      const nextMetadata = mutatedGeometryOrRemoval
        ? {
            ...state.workflowMetadata,
            updatedAt: new Date().toISOString(),
            isDirty: true,
          }
        : state.workflowMetadata;

      return {
        nodes: nextNodes,
        selectedNodeId: nextSelectedId,
        selectedNode: resolveSelectedNode(nextNodes, nextSelectedId),
        undoHistory,
        redoHistory,
        workflowMetadata: nextMetadata,
      };
    }),

  onEdgesChange: (changes) =>
    set((state) => {
      const removals = changes.getByType('remove');
      const undoHistory = removals.length > 0 ? pushUndo(state) : state.undoHistory;
      const redoHistory = removals.length > 0 ? [] : state.redoHistory;
      const nextEdges = changes.applyTo(state.edges);

      return {
        edges: nextEdges,
        undoHistory,
        redoHistory,
        workflowMetadata:
          removals.length > 0
            ? {
                ...state.workflowMetadata,
                updatedAt: new Date().toISOString(),
                isDirty: true,
              }
            : state.workflowMetadata,
      };
    }),

  addNode: (subtypeOrNode, position) => {
    const state = get();
    const newNode =
      typeof subtypeOrNode === 'string'
        ? createNodeFromSubtype(subtypeOrNode, position, state.nodes)
        : subtypeOrNode;

    const deselectedNodes = state.nodes.map((n) =>
      n.selected ? { ...n, selected: false } : n
    );
    const nodeWithSelection = { ...newNode, selected: true };
    const nextNodes = [...deselectedNodes, nodeWithSelection];

    set({
      nodes: nextNodes,
      selectedNodeId: nodeWithSelection.id,
      selectedNode: nodeWithSelection,
      undoHistory: pushUndo(state),
      redoHistory: [],
      workflowMetadata: {
        ...state.workflowMetadata,
        updatedAt: new Date().toISOString(),
        isDirty: true,
      },
      consoleLogs: [
        ...state.consoleLogs.slice(-99),
        createLogEntry('info', `Added ${nodeWithSelection.data.label} (${nodeWithSelection.id}).`),
      ],
    });
    return nodeWithSelection;
  },

  updateNode: (nodeId, updates) =>
    set((state) => {
      const target = state.nodes.find((n) => n.id === nodeId);
      if (!target) return state;

      const nextNodes = state.nodes.map((node) => {
        if (node.id !== nodeId) return node;
        return {
          ...node,
          data: {
            ...node.data,
            ...updates,
            config: updates.config
              ? { ...node.data.config, ...updates.config }
              : node.data.config,
          },
        };
      });

      return {
        nodes: nextNodes,
        selectedNode: resolveSelectedNode(nextNodes, state.selectedNodeId),
        undoHistory: pushUndo(state),
        redoHistory: [],
        workflowMetadata: {
          ...state.workflowMetadata,
          updatedAt: new Date().toISOString(),
          isDirty: true,
        },
      };
    }),

  deleteNode: (nodeId) =>
    set((state) => {
      const target = state.nodes.find((n) => n.id === nodeId);
      if (!target) return state;

      const nextNodes = state.nodes.filter((n) => n.id !== nodeId);
      const nextEdges = state.edges.filter(
        (e) => e.source !== nodeId && e.target !== nodeId
      );
      const nextSelectedId = state.selectedNodeId === nodeId ? null : state.selectedNodeId;

      return {
        nodes: nextNodes,
        edges: nextEdges,
        selectedNodeId: nextSelectedId,
        selectedNode: resolveSelectedNode(nextNodes, nextSelectedId),
        undoHistory: pushUndo(state),
        redoHistory: [],
        workflowMetadata: {
          ...state.workflowMetadata,
          updatedAt: new Date().toISOString(),
          isDirty: true,
        },
        consoleLogs: [
          ...state.consoleLogs.slice(-99),
          createLogEntry('info', `Deleted node "${target.data?.label || nodeId}" (${nodeId}).`),
        ],
      };
    }),

  duplicateNode: (nodeId) => {
    const state = get();
    const source = state.nodes.find((n) => n.id === nodeId);
    if (!source) return null;

    const newId = generateUniqueNodeId(source.data?.subtype || 'node', state.nodes);
    const cloned = {
      ...deepClone(source),
      id: newId,
      position: {
        x: Math.round(source.position.x + 48),
        y: Math.round(source.position.y + 48),
      },
      selected: true,
      data: {
        ...deepClone(source.data),
        label: `${source.data?.label || 'Node'} Copy`,
      },
    };

    const nextNodes = [
      ...state.nodes.map((n) => (n.selected ? { ...n, selected: false } : n)),
      cloned,
    ];

    set({
      nodes: nextNodes,
      selectedNodeId: cloned.id,
      selectedNode: cloned,
      undoHistory: pushUndo(state),
      redoHistory: [],
      workflowMetadata: {
        ...state.workflowMetadata,
        updatedAt: new Date().toISOString(),
        isDirty: true,
      },
      consoleLogs: [
        ...state.consoleLogs.slice(-99),
        createLogEntry('info', `Duplicated "${source.data?.label || nodeId}" as ${cloned.id}.`),
      ],
    });

    return cloned;
  },

  addEdge: (connection) => {
    const state = get();
    const check = validateConnection(connection, state.nodes, state.edges);
    if (!check.valid) {
      set({
        consoleLogs: [
          ...state.consoleLogs.slice(-99),
          createLogEntry('warn', `Blocked connection: ${check.reason}`),
        ],
      });
      return false;
    }

    const edgePayload = {
      ...connection,
      id: `edge_${connection.source}_${connection.sourceHandle || 'out'}_${connection.target}_${connection.targetHandle || 'in'}`,
      animated: true,
    };

    const nextEdges = rfAddEdge(edgePayload, state.edges);

    set({
      edges: nextEdges,
      undoHistory: pushUndo(state),
      redoHistory: [],
      workflowMetadata: {
        ...state.workflowMetadata,
        updatedAt: new Date().toISOString(),
        isDirty: true,
      },
      consoleLogs: [
        ...state.consoleLogs.slice(-99),
        createLogEntry('info', `Connected ${connection.source} -> ${connection.target}.`),
      ],
    });
    return true;
  },

  deleteEdge: (edgeId) =>
    set((state) => {
      const nextEdges = state.edges.filter((e) => e.id !== edgeId);
      if (nextEdges.length === state.edges.length) return state;
      return {
        edges: nextEdges,
        undoHistory: pushUndo(state),
        redoHistory: [],
        workflowMetadata: {
          ...state.workflowMetadata,
          updatedAt: new Date().toISOString(),
          isDirty: true,
        },
        consoleLogs: [
          ...state.consoleLogs.slice(-99),
          createLogEntry('info', `Removed connection ${edgeId}.`),
        ],
      };
    }),

  selectNode: (nodeId) =>
    set((state) => {
      if (state.selectedNodeId === nodeId) return state;
      const nextNodes = state.nodes.map((n) => ({
        ...n,
        selected: n.id === nodeId,
      }));
      return {
        nodes: nextNodes,
        selectedNodeId: nodeId,
        selectedNode: resolveSelectedNode(nextNodes, nodeId),
      };
    }),

  updateWorkflowName: (workflowName) =>
    set((state) => ({
      workflowName,
      workflowMetadata: {
        ...state.workflowMetadata,
        updatedAt: new Date().toISOString(),
        isDirty: true,
      },
    })),

  undo: () =>
    set((state) => {
      if (state.undoHistory.length === 0) return state;
      const previous = state.undoHistory[state.undoHistory.length - 1];
      const nextUndo = state.undoHistory.slice(0, -1);
      const nextRedo = [createSnapshot(state), ...state.redoHistory].slice(0, MAX_HISTORY);
      const nextSelectedId =
        state.selectedNodeId && previous.nodes.some((n) => n.id === state.selectedNodeId)
          ? state.selectedNodeId
          : null;

      return {
        nodes: previous.nodes,
        edges: previous.edges,
        workflowName: previous.workflowName,
        selectedNodeId: nextSelectedId,
        selectedNode: resolveSelectedNode(previous.nodes, nextSelectedId),
        undoHistory: nextUndo,
        redoHistory: nextRedo,
        workflowMetadata: {
          ...state.workflowMetadata,
          updatedAt: new Date().toISOString(),
          isDirty: true,
        },
        consoleLogs: [
          ...state.consoleLogs.slice(-99),
          createLogEntry('info', 'Undid last workflow edit.'),
        ],
      };
    }),

  redo: () =>
    set((state) => {
      if (state.redoHistory.length === 0) return state;
      const nextSnapshot = state.redoHistory[0];
      const nextRedo = state.redoHistory.slice(1);
      const nextUndo = [...state.undoHistory, createSnapshot(state)].slice(-MAX_HISTORY);
      const nextSelectedId =
        state.selectedNodeId && nextSnapshot.nodes.some((n) => n.id === state.selectedNodeId)
          ? state.selectedNodeId
          : null;

      return {
        nodes: nextSnapshot.nodes,
        edges: nextSnapshot.edges,
        workflowName: nextSnapshot.workflowName,
        selectedNodeId: nextSelectedId,
        selectedNode: resolveSelectedNode(nextSnapshot.nodes, nextSelectedId),
        undoHistory: nextUndo,
        redoHistory: nextRedo,
        workflowMetadata: {
          ...state.workflowMetadata,
          updatedAt: new Date().toISOString(),
          isDirty: true,
        },
        consoleLogs: [
          ...state.consoleLogs.slice(-99),
          createLogEntry('info', 'Redid workflow edit.'),
        ],
      };
    }),

  clearWorkflow: () => {
    const state = get();
    const freshMeta = createInitialMetadata();
    try {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore storage failures in restricted contexts
    }

    set({
      nodes: [],
      edges: [],
      selectedNodeId: null,
      selectedNode: null,
      workflowName: 'Untitled Workflow',
      workflowMetadata: freshMeta,
      undoHistory: pushUndo(state),
      redoHistory: [],
      validationResults: null,
      consoleLogs: [
        ...state.consoleLogs.slice(-99),
        createLogEntry('info', 'Started a new blank workflow.'),
      ],
    });
  },

  saveDraft: () => {
    const state = get();
    const savedAt = new Date().toISOString();
    const nextMetadata = {
      ...state.workflowMetadata,
      lastSavedAt: savedAt,
      updatedAt: savedAt,
      isDirty: false,
    };

    try {
      const payload = {
        workflowName: state.workflowName,
        nodes: state.nodes,
        edges: state.edges,
        workflowMetadata: nextMetadata,
      };
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(payload));
      set({
        workflowMetadata: nextMetadata,
        consoleLogs: [
          ...state.consoleLogs.slice(-99),
          createLogEntry(
            'success',
            `Saved local draft "${state.workflowName}" (${state.nodes.length} nodes, ${state.edges.length} edges).`
          ),
        ],
      });
      return true;
    } catch (err) {
      set({
        consoleLogs: [
          ...state.consoleLogs.slice(-99),
          createLogEntry('error', `Failed to save local draft: ${err.message}`),
        ],
      });
      return false;
    }
  },

  restoreDraft: () => {
    const draft = loadSavedDraftFromStorage();
    if (!draft) return false;
    set((state) => ({
      nodes: draft.nodes,
      edges: draft.edges,
      workflowName: draft.workflowName || 'Untitled Workflow',
      selectedNodeId: null,
      selectedNode: null,
      workflowMetadata: {
        ...createInitialMetadata(),
        ...(draft.workflowMetadata || {}),
        isDirty: false,
      },
      undoHistory: [],
      redoHistory: [],
      validationResults: null,
      consoleLogs: [
        ...state.consoleLogs.slice(-99),
        createLogEntry('info', `Loaded local draft "${draft.workflowName || 'Untitled Workflow'}".`),
      ],
    }));
    return true;
  },

  loadSampleWorkflow: () => {
    const state = get();
    const sample = createSampleWorkflow();
    set({
      nodes: sample.nodes,
      edges: sample.edges,
      workflowName: sample.workflowName,
      selectedNodeId: null,
      selectedNode: null,
      undoHistory: state.nodes.length > 0 ? pushUndo(state) : state.undoHistory,
      redoHistory: [],
      validationResults: null,
      workflowMetadata: {
        ...state.workflowMetadata,
        updatedAt: new Date().toISOString(),
        isDirty: true,
        source: 'sample_template',
      },
      consoleLogs: [
        ...state.consoleLogs.slice(-99),
        createLogEntry(
          'info',
          'Loaded sample workflow: Input -> Research Agent -> Analysis Agent -> Report Writer -> Output.'
        ),
      ],
    });
  },

  runValidation: () => {
    const state = get();
    const results = validateWorkflowGraph(state.nodes, state.edges);
    const level = results.errors.length > 0 ? 'error' : results.warnings.length > 0 ? 'warn' : 'success';
    const summary = results.valid
      ? `Validation passed (${results.warnings.length} warning${results.warnings.length === 1 ? '' : 's'}).`
      : `Validation failed: ${results.errors.length} error(s), ${results.warnings.length} warning(s).`;

    set({
      validationResults: results,
      consoleLogs: [...state.consoleLogs.slice(-99), createLogEntry(level, summary)],
    });
    return results;
  },
}));

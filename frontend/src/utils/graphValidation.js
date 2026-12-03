import { getPortType } from './nodeFactory.js';

/**
 * Validate a proposed React Flow connection before it is created.
 * Returns { valid: boolean, reason?: string }.
 */
export function validateConnection(connection, nodes, edges) {
  const { source, target, sourceHandle, targetHandle } = connection;

  if (!source || !target) {
    return { valid: false, reason: 'Connection must specify both source and target nodes.' };
  }

  if (source === target) {
    return { valid: false, reason: 'Self-connections are not allowed.' };
  }

  const sourceNode = nodes.find((n) => n.id === source);
  const targetNode = nodes.find((n) => n.id === target);

  if (!sourceNode || !targetNode) {
    return { valid: false, reason: 'Connection references a missing node.' };
  }

  const sourcePortType = getPortType(sourceNode, sourceHandle, 'source');
  const targetPortType = getPortType(targetNode, targetHandle, 'target');

  if (!sourcePortType || !targetPortType) {
    return { valid: false, reason: 'Selected node port does not support that connection direction.' };
  }

  if (sourcePortType !== targetPortType) {
    return {
      valid: false,
      reason: `Incompatible ports: "${sourcePortType}" output cannot connect to "${targetPortType}" input.`,
    };
  }

  const duplicate = edges.some(
    (edge) =>
      edge.source === source &&
      edge.target === target &&
      (edge.sourceHandle || 'out') === (sourceHandle || 'out') &&
      (edge.targetHandle || 'in') === (targetHandle || 'in')
  );

  if (duplicate) {
    return { valid: false, reason: 'Duplicate connection between these ports already exists.' };
  }

  return { valid: true };
}

/**
 * Preliminary Phase 2 frontend graph validation.
 * Full authoritative validation belongs to the Phase 4 backend engine.
 */
export function validateWorkflowGraph(nodes, edges) {
  const errors = [];
  const warnings = [];
  const nodeIssues = {};

  const pushNodeIssue = (nodeId, severity, message, code) => {
    if (!nodeIssues[nodeId]) {
      nodeIssues[nodeId] = { errors: [], warnings: [] };
    }
    if (severity === 'error') {
      nodeIssues[nodeId].errors.push({ code, message });
      errors.push({ code, nodeId, message, severity: 'error' });
    } else {
      nodeIssues[nodeId].warnings.push({ code, message });
      warnings.push({ code, nodeId, message, severity: 'warning' });
    }
  };

  // 1. At least one node exists
  if (!nodes || nodes.length === 0) {
    errors.push({
      code: 'EMPTY_GRAPH',
      nodeId: null,
      message: 'Workflow has no nodes. Drag nodes from the sidebar or load the sample workflow.',
      severity: 'error',
    });
    return {
      valid: false,
      errors,
      warnings,
      nodeIssues,
      checkedAt: new Date().toISOString(),
    };
  }

  // 2. Node IDs are unique
  const seenIds = new Set();
  const nodeMap = new Map();
  for (const node of nodes) {
    if (seenIds.has(node.id)) {
      pushNodeIssue(node.id, 'error', `Duplicate node ID "${node.id}".`, 'DUPLICATE_NODE_ID');
    } else {
      seenIds.add(node.id);
      nodeMap.set(node.id, node);
    }
  }

  // 3. Edge integrity checks
  const connectedNodeIds = new Set();
  for (const edge of edges) {
    if (edge.source === edge.target) {
      pushNodeIssue(
        edge.source,
        'error',
        `Node "${edge.source}" has a self-connection (${edge.id}).`,
        'SELF_CONNECTION'
      );
      continue;
    }

    const src = nodeMap.get(edge.source);
    const tgt = nodeMap.get(edge.target);

    if (!src || !tgt) {
      errors.push({
        code: 'DANGLING_EDGE',
        nodeId: src ? edge.source : tgt ? edge.target : null,
        message: `Connection "${edge.id}" references missing node(s): ${edge.source} -> ${edge.target}.`,
        severity: 'error',
      });
      continue;
    }

    connectedNodeIds.add(edge.source);
    connectedNodeIds.add(edge.target);

    const srcPort = getPortType(src, edge.sourceHandle, 'source');
    const tgtPort = getPortType(tgt, edge.targetHandle, 'target');
    if (!srcPort || !tgtPort) {
      pushNodeIssue(
        edge.target,
        'error',
        `Invalid port connection "${edge.id}" between "${src.data?.label || src.id}" and "${tgt.data?.label || tgt.id}".`,
        'INVALID_PORT'
      );
    } else if (srcPort !== tgtPort) {
      pushNodeIssue(
        edge.target,
        'error',
        `Incompatible connection from "${src.data?.label || src.id}" (${srcPort}) to "${tgt.data?.label || tgt.id}" (${tgtPort}).`,
        'INCOMPATIBLE_PORTS'
      );
    }
  }

  // 4. Per-node configuration & connectivity checks
  let hasInputNode = false;
  let hasOutputNode = false;

  for (const node of nodes) {
    const label = node.data?.label?.trim() || node.id;
    const category = node.data?.category;
    const subtype = node.data?.subtype;
    const config = node.data?.config || {};

    if (!node.data?.label?.trim()) {
      pushNodeIssue(node.id, 'error', `Node "${node.id}" is missing a node name.`, 'MISSING_NODE_NAME');
    }

    if (category === 'agent') {
      if (!config.agentName?.trim()) {
        pushNodeIssue(node.id, 'error', `${label}: Agent name is required.`, 'MISSING_AGENT_NAME');
      }
      if (!config.model?.trim()) {
        pushNodeIssue(node.id, 'error', `${label}: Model selection is required.`, 'MISSING_MODEL');
      }
      if (!config.instruction?.trim()) {
        pushNodeIssue(node.id, 'error', `${label}: Agent instruction is required.`, 'MISSING_INSTRUCTION');
      }
    }

    if (category === 'tool') {
      if (!config.toolName?.trim()) {
        pushNodeIssue(node.id, 'error', `${label}: Tool name is required.`, 'MISSING_TOOL_NAME');
      }
      if (!config.description?.trim()) {
        pushNodeIssue(node.id, 'warning', `${label}: Tool description is recommended.`, 'MISSING_TOOL_DESCRIPTION');
      }
    }

    if (category === 'control') {
      if (!config.controlType?.trim()) {
        pushNodeIssue(node.id, 'error', `${label}: Control type is required.`, 'MISSING_CONTROL_TYPE');
      }
      if (subtype === 'conditional' && !config.conditionExpression?.trim()) {
        pushNodeIssue(
          node.id,
          'error',
          `${label}: Conditional routing expression is required.`,
          'MISSING_CONDITION'
        );
      }
    }

    if (subtype === 'input') {
      hasInputNode = true;
      if (!config.fieldName?.trim() || !config.dataType?.trim()) {
        pushNodeIssue(
          node.id,
          'error',
          `${label}: Input field name and data type must be configured.`,
          'UNCONFIGURED_INPUT'
        );
      }
    }

    if (subtype === 'output') {
      hasOutputNode = true;
      if (!config.fieldName?.trim() || !config.dataType?.trim()) {
        pushNodeIssue(
          node.id,
          'error',
          `${label}: Output field name and data type must be configured.`,
          'UNCONFIGURED_OUTPUT'
        );
      }
    }

    // Disconnected node warning when graph has multiple nodes
    if (nodes.length > 1 && !connectedNodeIds.has(node.id)) {
      pushNodeIssue(
        node.id,
        'warning',
        `${label} is disconnected from the rest of the workflow.`,
        'DISCONNECTED_NODE'
      );
    }
  }

  if (!hasInputNode) {
    warnings.push({
      code: 'NO_INPUT_NODE',
      nodeId: null,
      message: 'Workflow does not contain an Input node.',
      severity: 'warning',
    });
  }

  if (!hasOutputNode) {
    warnings.push({
      code: 'NO_OUTPUT_NODE',
      nodeId: null,
      message: 'Workflow does not contain an Output node.',
      severity: 'warning',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    nodeIssues,
    checkedAt: new Date().toISOString(),
  };
}

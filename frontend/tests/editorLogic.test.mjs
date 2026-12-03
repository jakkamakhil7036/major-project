import assert from 'node:assert/strict';
import test from 'node:test';

// Provide minimal browser localStorage mock for Node test environment
const memoryStorage = new Map();
globalThis.window = {
  localStorage: {
    getItem: (key) => (memoryStorage.has(key) ? memoryStorage.get(key) : null),
    setItem: (key, value) => memoryStorage.set(key, String(value)),
    removeItem: (key) => memoryStorage.delete(key),
  },
};

const {
  NODE_CATEGORIES,
  createNodeFromSubtype,
  createSampleWorkflow,
} = await import('../src/utils/nodeFactory.js');
const { validateConnection, validateWorkflowGraph } = await import(
  '../src/utils/graphValidation.js'
);
const { useWorkflowStore, DRAFT_STORAGE_KEY } = await import(
  '../src/store/workflowStore.js'
);

test('node catalog covers all 4 required categories and 12 subtypes', () => {
  const categoryIds = NODE_CATEGORIES.map((c) => c.id);
  assert.deepEqual(categoryIds, ['agent', 'tool', 'control', 'data']);
  const totalItems = NODE_CATEGORIES.reduce((sum, c) => sum + c.items.length, 0);
  assert.equal(totalItems, 12);
});

test('createNodeFromSubtype generates unique IDs and default config', () => {
  const n1 = createNodeFromSubtype('llm_agent', { x: 100, y: 200 }, []);
  const n2 = createNodeFromSubtype('llm_agent', { x: 200, y: 200 }, [n1]);
  assert.notEqual(n1.id, n2.id);
  assert.equal(n1.type, 'agentNode');
  assert.equal(n1.data.config.model, 'gemini-2.5-flash');
});

test('validateConnection rejects self-connections, incompatible ports, and duplicates', () => {
  const input = createNodeFromSubtype('input', { x: 0, y: 0 }, []);
  const agent = createNodeFromSubtype('llm_agent', { x: 200, y: 0 }, [input]);
  const tool = createNodeFromSubtype('calculator', { x: 200, y: 200 }, [input, agent]);
  const nodes = [input, agent, tool];

  const selfConn = validateConnection(
    { source: agent.id, sourceHandle: 'out', target: agent.id, targetHandle: 'in' },
    nodes,
    []
  );
  assert.equal(selfConn.valid, false);

  const toolToFlow = validateConnection(
    { source: tool.id, sourceHandle: 'tool-out', target: agent.id, targetHandle: 'in' },
    nodes,
    []
  );
  assert.equal(toolToFlow.valid, false);

  const toolToTools = validateConnection(
    { source: tool.id, sourceHandle: 'tool-out', target: agent.id, targetHandle: 'tools' },
    nodes,
    []
  );
  assert.equal(toolToTools.valid, true);

  const existingEdges = [
    {
      id: 'e1',
      source: input.id,
      sourceHandle: 'out',
      target: agent.id,
      targetHandle: 'in',
    },
  ];
  const dup = validateConnection(
    { source: input.id, sourceHandle: 'out', target: agent.id, targetHandle: 'in' },
    nodes,
    existingEdges
  );
  assert.equal(dup.valid, false);
});

test('workflowStore supports add, update, duplicate, delete, undo, redo, sample, and saveDraft', () => {
  const store = useWorkflowStore;
  store.getState().clearWorkflow();
  assert.equal(store.getState().nodes.length, 0);

  // Add node & edit
  const added = store.getState().addNode('llm_agent', { x: 50, y: 50 });
  assert.equal(store.getState().nodes.length, 1);
  assert.equal(store.getState().selectedNode?.id, added.id);

  store.getState().updateNode(added.id, {
    label: 'Planner Agent',
    config: { instruction: '' },
  });
  assert.equal(store.getState().selectedNode?.data.label, 'Planner Agent');

  // Validation should catch missing instruction
  const badValidation = store.getState().runValidation();
  assert.equal(badValidation.valid, false);
  assert.ok(
    badValidation.errors.some((e) => e.code === 'MISSING_INSTRUCTION')
  );

  // Undo restores instruction
  store.getState().undo();
  assert.equal(store.getState().selectedNode?.data.label, 'LLM Agent');
  store.getState().redo();
  assert.equal(store.getState().selectedNode?.data.label, 'Planner Agent');

  // Duplicate & delete
  const dup = store.getState().duplicateNode(added.id);
  assert.equal(store.getState().nodes.length, 2);
  store.getState().deleteNode(dup.id);
  assert.equal(store.getState().nodes.length, 1);

  // Load sample workflow & validate
  store.getState().loadSampleWorkflow();
  assert.equal(store.getState().nodes.length, 5);
  assert.equal(store.getState().edges.length, 4);
  const sampleValidation = store.getState().runValidation();
  assert.equal(sampleValidation.valid, true);
  assert.equal(sampleValidation.errors.length, 0);

  // Save draft & verify localStorage persistence
  const saved = store.getState().saveDraft();
  assert.equal(saved, true);
  const raw = globalThis.window.localStorage.getItem(DRAFT_STORAGE_KEY);
  assert.ok(raw);
  const parsed = JSON.parse(raw);
  assert.equal(parsed.nodes.length, 5);
  assert.equal(parsed.edges.length, 4);

  // Also check createSampleWorkflow helper
  const directSample = createSampleWorkflow();
  const directCheck = validateWorkflowGraph(directSample.nodes, directSample.edges);
  assert.equal(directCheck.valid, true);
});

test('validation covers all 7 QA scenarios and distinguishes errors from warnings', () => {
  // 1. Empty workflow
  const emptyRes = validateWorkflowGraph([], []);
  assert.equal(emptyRes.valid, false);
  assert.ok(emptyRes.errors.some((e) => e.code === 'EMPTY_GRAPH'));

  // 2. Workflow with one valid agent
  const singleAgent = createNodeFromSubtype('llm_agent', { x: 0, y: 0 }, []);
  const singleRes = validateWorkflowGraph([singleAgent], []);
  assert.equal(singleRes.valid, true);
  assert.equal(singleRes.errors.length, 0);
  assert.ok(singleRes.warnings.some((w) => w.code === 'NO_INPUT_NODE'));
  assert.ok(singleRes.warnings.some((w) => w.code === 'NO_OUTPUT_NODE'));

  // 3. Agent without required instructions
  const noInstrAgent = {
    ...singleAgent,
    data: { ...singleAgent.data, config: { ...singleAgent.data.config, instruction: '   ' } },
  };
  const noInstrRes = validateWorkflowGraph([noInstrAgent], []);
  assert.equal(noInstrRes.valid, false);
  assert.ok(noInstrRes.errors.some((e) => e.code === 'MISSING_INSTRUCTION'));

  // 4. Invalid / disconnected edges (dangling, self-loop, invalid output->input port, disconnected node)
  const input = createNodeFromSubtype('input', { x: 0, y: 0 }, [singleAgent]);
  const output = createNodeFromSubtype('output', { x: 300, y: 0 }, [singleAgent, input]);
  const invalidEdgesRes = validateWorkflowGraph(
    [input, singleAgent, output],
    [
      { id: 'e_dangling', source: input.id, target: 'missing_node' },
      { id: 'e_self', source: singleAgent.id, target: singleAgent.id },
      { id: 'e_bad_port', source: output.id, sourceHandle: 'out', target: input.id, targetHandle: 'in' },
    ]
  );
  assert.equal(invalidEdgesRes.valid, false);
  assert.ok(invalidEdgesRes.errors.some((e) => e.code === 'DANGLING_EDGE'));
  assert.ok(invalidEdgesRes.errors.some((e) => e.code === 'SELF_CONNECTION'));
  assert.ok(invalidEdgesRes.errors.some((e) => e.code === 'INVALID_PORT'));
  assert.ok(invalidEdgesRes.warnings.some((w) => w.code === 'DISCONNECTED_NODE'));

  // 5. Duplicate node IDs
  const dupRes = validateWorkflowGraph([singleAgent, { ...singleAgent }], []);
  assert.equal(dupRes.valid, false);
  assert.ok(dupRes.errors.some((e) => e.code === 'DUPLICATE_NODE_ID'));

  // 6. Workflow with no output node
  const noOutRes = validateWorkflowGraph(
    [input, singleAgent],
    [{ id: 'e1', source: input.id, sourceHandle: 'out', target: singleAgent.id, targetHandle: 'in' }]
  );
  assert.equal(noOutRes.valid, true);
  assert.ok(noOutRes.warnings.some((w) => w.code === 'NO_OUTPUT_NODE'));

  // 7. Valid Input -> Agent -> Output workflow
  const validRes = validateWorkflowGraph(
    [input, singleAgent, output],
    [
      { id: 'e1', source: input.id, sourceHandle: 'out', target: singleAgent.id, targetHandle: 'in' },
      { id: 'e2', source: singleAgent.id, sourceHandle: 'out', target: output.id, targetHandle: 'in' },
    ]
  );
  assert.equal(validRes.valid, true);
  assert.equal(validRes.errors.length, 0);
  assert.equal(validRes.warnings.length, 0);
});

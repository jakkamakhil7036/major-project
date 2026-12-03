/**
 * Node catalog, unique node factory, port definitions, and sample workflow builder
 * for the ADK Studio Phase 2 Visual Workflow Editor.
 */

export const NODE_CATEGORIES = [
  {
    id: 'agent',
    label: 'Agents',
    accent: 'sky',
    items: [
      {
        subtype: 'llm_agent',
        reactFlowType: 'agentNode',
        label: 'LLM Agent',
        shortDesc: 'Autonomous Gemini-powered reasoning agent',
        defaultConfig: {
          agentName: 'llm_agent',
          model: 'gemini-2.5-flash',
          instruction: 'Analyze the input carefully and produce a clear response.',
          temperature: 0.4,
          description: 'General-purpose LLM agent node',
        },
      },
      {
        subtype: 'coordinator_agent',
        reactFlowType: 'agentNode',
        label: 'Coordinator Agent',
        shortDesc: 'Delegates subtasks across specialized agents',
        defaultConfig: {
          agentName: 'coordinator_agent',
          model: 'gemini-2.5-pro',
          instruction: 'Coordinate specialist agents and synthesize their outputs.',
          temperature: 0.2,
          description: 'Multi-agent orchestrator / supervisor',
        },
      },
      {
        subtype: 'specialist_agent',
        reactFlowType: 'agentNode',
        label: 'Specialist Agent',
        shortDesc: 'Focused domain expert for targeted tasks',
        defaultConfig: {
          agentName: 'specialist_agent',
          model: 'gemini-2.5-flash',
          instruction: 'Execute your assigned domain specialty with high precision.',
          temperature: 0.3,
          description: 'Domain-specialized worker agent',
        },
      },
    ],
  },
  {
    id: 'tool',
    label: 'Tools',
    accent: 'amber',
    items: [
      {
        subtype: 'calculator',
        reactFlowType: 'toolNode',
        label: 'Calculator',
        shortDesc: 'Evaluates deterministic arithmetic expressions',
        defaultConfig: {
          toolName: 'calculator_tool',
          description: 'Evaluate mathematical expressions safely.',
          parameters: [
            { name: 'expression', type: 'string', description: 'Math expression to evaluate', required: true },
          ],
        },
      },
      {
        subtype: 'search_tool',
        reactFlowType: 'toolNode',
        label: 'Search Tool',
        shortDesc: 'Retrieves relevant documents or web context',
        defaultConfig: {
          toolName: 'search_tool',
          description: 'Search external knowledge sources for supporting facts.',
          parameters: [
            { name: 'query', type: 'string', description: 'Search query text', required: true },
            { name: 'max_results', type: 'number', description: 'Maximum results to return', required: false },
          ],
        },
      },
      {
        subtype: 'python_function',
        reactFlowType: 'toolNode',
        label: 'Python Function',
        shortDesc: 'Custom typed Python callable tool',
        defaultConfig: {
          toolName: 'custom_python_fn',
          description: 'Execute a structured Python helper function.',
          parameters: [
            { name: 'payload', type: 'json', description: 'Structured input dictionary', required: true },
          ],
        },
      },
      {
        subtype: 'custom_api_tool',
        reactFlowType: 'toolNode',
        label: 'Custom API Tool',
        shortDesc: 'Calls an external REST or HTTP endpoint',
        defaultConfig: {
          toolName: 'custom_api_tool',
          description: 'Invoke an external REST API endpoint.',
          parameters: [
            { name: 'endpoint', type: 'string', description: 'Target API route or resource', required: true },
            { name: 'method', type: 'string', description: 'HTTP method (GET/POST)', required: true },
          ],
        },
      },
    ],
  },
  {
    id: 'control',
    label: 'Control',
    accent: 'violet',
    items: [
      {
        subtype: 'sequential',
        reactFlowType: 'controlNode',
        label: 'Sequential',
        shortDesc: 'Executes connected steps in deterministic order',
        defaultConfig: {
          controlType: 'sequential',
          routingConfig: 'Run downstream stages strictly in sequence.',
          maxConcurrency: 1,
          conditionExpression: '',
        },
      },
      {
        subtype: 'parallel',
        reactFlowType: 'controlNode',
        label: 'Parallel',
        shortDesc: 'Fans out execution across concurrent branches',
        defaultConfig: {
          controlType: 'parallel',
          routingConfig: 'Execute connected branches concurrently and gather outputs.',
          maxConcurrency: 4,
          conditionExpression: '',
        },
      },
      {
        subtype: 'conditional',
        reactFlowType: 'controlNode',
        label: 'Conditional',
        shortDesc: 'Routes flow based on state or output predicates',
        defaultConfig: {
          controlType: 'conditional',
          routingConfig: 'Route to matching branch when condition evaluates true.',
          maxConcurrency: 1,
          conditionExpression: 'state.confidence >= 0.8',
        },
      },
    ],
  },
  {
    id: 'data',
    label: 'Data',
    accent: 'emerald',
    items: [
      {
        subtype: 'input',
        reactFlowType: 'inputNode',
        label: 'Input',
        shortDesc: 'Entry schema and initial payload for the workflow',
        defaultConfig: {
          fieldName: 'user_query',
          dataType: 'string',
          description: 'Initial prompt or structured input passed into the workflow.',
        },
      },
      {
        subtype: 'output',
        reactFlowType: 'outputNode',
        label: 'Output',
        shortDesc: 'Final response schema emitted by the workflow',
        defaultConfig: {
          fieldName: 'final_response',
          dataType: 'string',
          description: 'Final synthesized output returned by the workflow.',
        },
      },
    ],
  },
];

export const ALL_NODE_TEMPLATES = NODE_CATEGORIES.flatMap((cat) =>
  cat.items.map((item) => ({ ...item, category: cat.id }))
);

export function getNodeTemplate(subtype) {
  return ALL_NODE_TEMPLATES.find((item) => item.subtype === subtype) || null;
}

/**
 * Port compatibility map:
 * - "flow" sources ("out") connect only to "flow" targets ("in")
 * - "tool" sources ("tool-out") connect only to "tool" targets ("tools")
 */
export function getPortType(node, handleId, direction) {
  if (!node) return null;
  const nodeType = node.type;

  if (direction === 'source') {
    if (nodeType === 'toolNode') return 'tool';
    if (nodeType === 'outputNode') return null;
    return handleId === 'tool-out' ? 'tool' : 'flow';
  }

  if (direction === 'target') {
    if (nodeType === 'inputNode' || nodeType === 'toolNode') return null;
    if (nodeType === 'agentNode' && handleId === 'tools') return 'tool';
    return 'flow';
  }

  return null;
}

export function generateUniqueNodeId(subtype, existingNodes = []) {
  const existingIds = new Set(existingNodes.map((n) => n.id));
  const prefix = `node_${subtype}`;
  let counter = existingNodes.length + 1;
  while (existingIds.has(`${prefix}_${counter}`)) {
    counter += 1;
  }
  return `${prefix}_${counter}`;
}

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export function createNodeFromSubtype(subtype, position, existingNodes = []) {
  const template = getNodeTemplate(subtype);
  if (!template) {
    throw new Error(`Unsupported node subtype: ${subtype}`);
  }

  const id = generateUniqueNodeId(subtype, existingNodes);

  return {
    id,
    type: template.reactFlowType,
    position: {
      x: Math.round(position?.x ?? 120),
      y: Math.round(position?.y ?? 120),
    },
    data: {
      label: template.label,
      category: template.category,
      subtype: template.subtype,
      description: template.shortDesc,
      config: deepClone(template.defaultConfig),
    },
  };
}

export function createSampleWorkflow() {
  const inputNode = {
    id: 'node_input_1',
    type: 'inputNode',
    position: { x: 60, y: 180 },
    data: {
      label: 'Input',
      category: 'data',
      subtype: 'input',
      description: 'Research topic or question from the user',
      config: {
        fieldName: 'research_topic',
        dataType: 'string',
        description: 'Topic submitted to the multi-agent research pipeline.',
      },
    },
  };

  const researchAgent = {
    id: 'node_llm_agent_2',
    type: 'agentNode',
    position: { x: 340, y: 180 },
    data: {
      label: 'Research Agent',
      category: 'agent',
      subtype: 'llm_agent',
      description: 'Gathers structured background evidence and key sources',
      config: {
        agentName: 'research_agent',
        model: 'gemini-2.5-flash',
        instruction:
          'Collect relevant facts, definitions, and primary sources for the given research topic.',
        temperature: 0.3,
        description: 'Primary information-gathering agent.',
      },
    },
  };

  const analysisAgent = {
    id: 'node_specialist_agent_3',
    type: 'agentNode',
    position: { x: 640, y: 180 },
    data: {
      label: 'Analysis Agent',
      category: 'agent',
      subtype: 'specialist_agent',
      description: 'Cross-checks claims and synthesizes analytical findings',
      config: {
        agentName: 'analysis_agent',
        model: 'gemini-2.5-pro',
        instruction:
          'Verify consistency of gathered findings, highlight trade-offs, and structure key insights.',
        temperature: 0.2,
        description: 'Analytical verification specialist.',
      },
    },
  };

  const reportWriter = {
    id: 'node_llm_agent_4',
    type: 'agentNode',
    position: { x: 940, y: 180 },
    data: {
      label: 'Report Writer',
      category: 'agent',
      subtype: 'llm_agent',
      description: 'Formats verified analysis into an executive report',
      config: {
        agentName: 'report_writer',
        model: 'gemini-2.5-flash',
        instruction:
          'Compile the verified findings into a well-structured markdown report with summary and conclusions.',
        temperature: 0.4,
        description: 'Structured report authoring agent.',
      },
    },
  };

  const outputNode = {
    id: 'node_output_5',
    type: 'outputNode',
    position: { x: 1240, y: 180 },
    data: {
      label: 'Output',
      category: 'data',
      subtype: 'output',
      description: 'Final structured research report output',
      config: {
        fieldName: 'structured_report',
        dataType: 'string',
        description: 'Markdown research report produced by the pipeline.',
      },
    },
  };

  const nodes = [inputNode, researchAgent, analysisAgent, reportWriter, outputNode];

  const edges = [
    {
      id: 'edge_input_research',
      source: 'node_input_1',
      sourceHandle: 'out',
      target: 'node_llm_agent_2',
      targetHandle: 'in',
      animated: true,
    },
    {
      id: 'edge_research_analysis',
      source: 'node_llm_agent_2',
      sourceHandle: 'out',
      target: 'node_specialist_agent_3',
      targetHandle: 'in',
      animated: true,
    },
    {
      id: 'edge_analysis_report',
      source: 'node_specialist_agent_3',
      sourceHandle: 'out',
      target: 'node_llm_agent_4',
      targetHandle: 'in',
      animated: true,
    },
    {
      id: 'edge_report_output',
      source: 'node_llm_agent_4',
      sourceHandle: 'out',
      target: 'node_output_5',
      targetHandle: 'in',
      animated: true,
    },
  ];

  return {
    workflowName: 'Research Assistant Pipeline',
    nodes,
    edges,
  };
}

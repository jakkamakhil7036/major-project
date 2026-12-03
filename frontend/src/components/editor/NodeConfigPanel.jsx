import { Copy, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { useWorkflowStore } from '../../store/workflowStore';

const MODEL_OPTIONS = [
  'gemini-2.5-flash',
  'gemini-2.5-pro',
  'gemini-2.0-flash',
];

const DATA_TYPE_OPTIONS = ['string', 'number', 'boolean', 'json', 'array'];
const CONTROL_TYPE_OPTIONS = ['sequential', 'parallel', 'conditional'];

export default function NodeConfigPanel() {
  const selectedNode = useWorkflowStore((s) => s.selectedNode);
  const validationResults = useWorkflowStore((s) => s.validationResults);
  const updateNode = useWorkflowStore((s) => s.updateNode);
  const duplicateNode = useWorkflowStore((s) => s.duplicateNode);
  const deleteNode = useWorkflowStore((s) => s.deleteNode);

  if (!selectedNode) {
    return (
      <aside className="flex w-72 shrink-0 flex-col border-l border-slate-800 bg-slate-950 p-4 xl:w-80">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <SlidersHorizontal className="h-4 w-4 text-slate-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Node Properties
          </h2>
        </div>
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <p className="text-xs font-medium text-slate-300">No node selected</p>
          <p className="mt-1.5 max-w-[220px] text-[11px] leading-relaxed text-slate-500">
            Click any node on the canvas to inspect and edit its properties,
            instructions, parameters, or routing rules.
          </p>
        </div>
      </aside>
    );
  }

  const { id, data } = selectedNode;
  const category = data?.category;
  const subtype = data?.subtype;
  const config = data?.config || {};
  const nodeIssues = validationResults?.nodeIssues?.[id];

  const updateConfig = (patch) => {
    updateNode(id, { config: patch });
  };

  const handleParamChange = (index, field, value) => {
    const currentParams = Array.isArray(config.parameters) ? config.parameters : [];
    const nextParams = currentParams.map((p, idx) =>
      idx === index ? { ...p, [field]: value } : p
    );
    updateConfig({ parameters: nextParams });
  };

  const handleAddParam = () => {
    const currentParams = Array.isArray(config.parameters) ? config.parameters : [];
    updateConfig({
      parameters: [
        ...currentParams,
        {
          name: `param_${currentParams.length + 1}`,
          type: 'string',
          description: '',
          required: true,
        },
      ],
    });
  };

  const handleRemoveParam = (index) => {
    const currentParams = Array.isArray(config.parameters) ? config.parameters : [];
    updateConfig({
      parameters: currentParams.filter((_, idx) => idx !== index),
    });
  };

  return (
    <aside className="flex w-72 shrink-0 flex-col border-l border-slate-800 bg-slate-950 xl:w-80">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-sky-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
            Node Properties
          </h2>
        </div>
        <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[10px] text-slate-300">
          {category}
        </span>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
        {/* Inline validation feedback for this node */}
        {(nodeIssues?.errors?.length > 0 || nodeIssues?.warnings?.length > 0) && (
          <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
            {nodeIssues.errors.map((err, i) => (
              <p key={`err_${i}`} className="text-[11px] text-rose-300">
                • {err.message}
              </p>
            ))}
            {nodeIssues.warnings.map((warn, i) => (
              <p key={`warn_${i}`} className="text-[11px] text-amber-300">
                • {warn.message}
              </p>
            ))}
          </div>
        )}

        {/* Common Properties */}
        <div className="space-y-3 border-b border-slate-800 pb-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Common
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-slate-300">
              Node Name <span className="text-rose-400">*</span>
            </label>
            <input
              type="text"
              value={data?.label || ''}
              onChange={(e) => updateNode(id, { label: e.target.value })}
              className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Node ID
              </label>
              <input
                type="text"
                readOnly
                value={id}
                className="w-full cursor-default rounded-md border border-slate-800 bg-slate-900/50 px-2 py-1.5 font-mono text-[11px] text-slate-400"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-400">
                Node Type
              </label>
              <input
                type="text"
                readOnly
                value={subtype || ''}
                className="w-full cursor-default rounded-md border border-slate-800 bg-slate-900/50 px-2 py-1.5 font-mono text-[11px] text-slate-400"
              />
            </div>
          </div>
        </div>

        {/* Agent Properties */}
        {category === 'agent' && (
          <div className="space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-400">
              Agent Configuration
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                Agent Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={config.agentName || ''}
                onChange={(e) => updateConfig({ agentName: e.target.value })}
                className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-sky-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                Model Selection <span className="text-rose-400">*</span>
              </label>
              <select
                value={config.model || 'gemini-2.5-flash'}
                onChange={(e) => updateConfig({ model: e.target.value })}
                className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-500"
              >
                {MODEL_OPTIONS.map((model) => (
                  <option key={model} value={model}>
                    {model}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                Instruction <span className="text-rose-400">*</span>
              </label>
              <textarea
                rows={4}
                value={config.instruction || ''}
                onChange={(e) => updateConfig({ instruction: e.target.value })}
                placeholder="Describe this agent's role and instructions..."
                className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs leading-relaxed text-slate-100 outline-none focus:border-sky-500"
              />
              {!config.instruction?.trim() && (
                <p className="mt-1 text-[10px] text-rose-400">
                  Instruction is required for agent validation.
                </p>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <label className="font-medium text-slate-300">Temperature</label>
                <span className="font-mono text-sky-300">
                  {Number(config.temperature ?? 0.4).toFixed(1)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={config.temperature ?? 0.4}
                onChange={(e) =>
                  updateConfig({ temperature: parseFloat(e.target.value) })
                }
                className="w-full accent-sky-400"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                Description
              </label>
              <textarea
                rows={2}
                value={config.description || ''}
                onChange={(e) => {
                  updateNode(id, {
                    description: e.target.value,
                    config: { description: e.target.value },
                  });
                }}
                className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-sky-500"
              />
            </div>
          </div>
        )}

        {/* Tool Properties */}
        {category === 'tool' && (
          <div className="space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
              Tool Configuration
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                Tool Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={config.toolName || ''}
                onChange={(e) => updateConfig({ toolName: e.target.value })}
                className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                Description
              </label>
              <textarea
                rows={2}
                value={config.description || ''}
                onChange={(e) => {
                  updateNode(id, {
                    description: e.target.value,
                    config: { description: e.target.value },
                  });
                }}
                className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-medium text-slate-300">
                  Parameters
                </span>
                <button
                  type="button"
                  onClick={handleAddParam}
                  className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-amber-300 hover:bg-slate-800"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              </div>

              <div className="space-y-2">
                {(Array.isArray(config.parameters) ? config.parameters : []).map(
                  (param, idx) => (
                    <div
                      key={idx}
                      className="space-y-1.5 rounded-md border border-slate-800 bg-slate-900/60 p-2"
                    >
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={param.name || ''}
                          onChange={(e) =>
                            handleParamChange(idx, 'name', e.target.value)
                          }
                          placeholder="name"
                          className="w-full rounded border border-slate-800 bg-slate-950 px-2 py-1 font-mono text-[11px] text-slate-100"
                        />
                        <select
                          value={param.type || 'string'}
                          onChange={(e) =>
                            handleParamChange(idx, 'type', e.target.value)
                          }
                          className="rounded border border-slate-800 bg-slate-950 px-1.5 py-1 text-[11px] text-slate-200"
                        >
                          {DATA_TYPE_OPTIONS.map((dt) => (
                            <option key={dt} value={dt}>
                              {dt}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleRemoveParam(idx)}
                          title="Remove parameter"
                          className="rounded p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={param.description || ''}
                        onChange={(e) =>
                          handleParamChange(idx, 'description', e.target.value)
                        }
                        placeholder="Parameter description"
                        className="w-full rounded border border-slate-800 bg-slate-950 px-2 py-1 text-[11px] text-slate-300"
                      />
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        )}

        {/* Control Properties */}
        {category === 'control' && (
          <div className="space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-violet-400">
              Control Configuration
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                Control Type <span className="text-rose-400">*</span>
              </label>
              <select
                value={config.controlType || subtype || 'sequential'}
                onChange={(e) =>
                  updateNode(id, {
                    subtype: e.target.value,
                    config: { controlType: e.target.value },
                  })
                }
                className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-violet-500"
              >
                {CONTROL_TYPE_OPTIONS.map((ct) => (
                  <option key={ct} value={ct}>
                    {ct}
                  </option>
                ))}
              </select>
            </div>

            {(config.controlType === 'conditional' || subtype === 'conditional') && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  Condition Expression <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  value={config.conditionExpression || ''}
                  onChange={(e) =>
                    updateConfig({ conditionExpression: e.target.value })
                  }
                  placeholder="e.g. state.confidence >= 0.8"
                  className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-violet-500"
                />
              </div>
            )}

            {(config.controlType === 'parallel' || subtype === 'parallel') && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-300">
                  Max Concurrency
                </label>
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={config.maxConcurrency ?? 4}
                  onChange={(e) =>
                    updateConfig({
                      maxConcurrency: Math.max(1, parseInt(e.target.value || '1', 10)),
                    })
                  }
                  className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-violet-500"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                Routing Configuration
              </label>
              <textarea
                rows={3}
                value={config.routingConfig || ''}
                onChange={(e) => {
                  updateNode(id, {
                    description: e.target.value,
                    config: { routingConfig: e.target.value },
                  });
                }}
                className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-violet-500"
              />
            </div>
          </div>
        )}

        {/* Input / Output Properties */}
        {category === 'data' && (
          <div className="space-y-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
              {subtype === 'input' ? 'Input Schema' : 'Output Schema'}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                Field Name <span className="text-rose-400">*</span>
              </label>
              <input
                type="text"
                value={config.fieldName || ''}
                onChange={(e) => updateConfig({ fieldName: e.target.value })}
                className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                Data Type <span className="text-rose-400">*</span>
              </label>
              <select
                value={config.dataType || 'string'}
                onChange={(e) => updateConfig({ dataType: e.target.value })}
                className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-500"
              >
                {DATA_TYPE_OPTIONS.map((dt) => (
                  <option key={dt} value={dt}>
                    {dt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-300">
                Description
              </label>
              <textarea
                rows={3}
                value={config.description || ''}
                onChange={(e) => {
                  updateNode(id, {
                    description: e.target.value,
                    config: { description: e.target.value },
                  });
                }}
                className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        )}
      </div>

      {/* Footer Actions */}
      <div className="flex items-center gap-2 border-t border-slate-800 p-3">
        <button
          type="button"
          onClick={() => duplicateNode(id)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
        >
          <Copy className="h-3.5 w-3.5" />
          Duplicate
        </button>
        <button
          type="button"
          onClick={() => deleteNode(id)}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete
        </button>
      </div>
    </aside>
  );
}

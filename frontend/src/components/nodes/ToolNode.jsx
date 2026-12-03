import { Handle, Position } from '@xyflow/react';
import { Calculator, Code2, Globe, Search, Wrench } from 'lucide-react';
import BaseNodeWrapper from './BaseNodeWrapper';

const TOOL_ICONS = {
  calculator: Calculator,
  search_tool: Search,
  python_function: Code2,
  custom_api_tool: Globe,
};

export default function ToolNode({ id, data, selected }) {
  const Icon = TOOL_ICONS[data?.subtype] || Wrench;
  const config = data?.config || {};
  const paramCount = Array.isArray(config.parameters) ? config.parameters.length : 0;

  return (
    <div className="relative">
      <BaseNodeWrapper
        id={id}
        selected={selected}
        accent="amber"
        icon={Icon}
        title={data?.label}
        subtitle={config.description || data?.description}
        typeLabel={data?.subtype?.replace('_', ' ') || 'Tool'}
      >
        <div className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-[10px]">
          <span className="truncate font-mono text-amber-300">
            {config.toolName || 'tool_fn'}
          </span>
          <span className="shrink-0 text-slate-400">
            {paramCount} param{paramCount === 1 ? '' : 's'}
          </span>
        </div>
      </BaseNodeWrapper>

      <Handle
        id="tool-out"
        type="source"
        position={Position.Right}
        title="Connect to an Agent's bottom tool port"
        className="!h-3 !w-3 !border-2 !border-slate-950 !bg-amber-400"
      />
    </div>
  );
}

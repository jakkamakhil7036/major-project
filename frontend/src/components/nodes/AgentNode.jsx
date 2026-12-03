import { Handle, Position } from '@xyflow/react';
import { Bot, Cpu, Network } from 'lucide-react';
import BaseNodeWrapper from './BaseNodeWrapper';

const AGENT_ICONS = {
  llm_agent: Bot,
  coordinator_agent: Network,
  specialist_agent: Cpu,
};

export default function AgentNode({ id, data, selected }) {
  const Icon = AGENT_ICONS[data?.subtype] || Bot;
  const config = data?.config || {};

  return (
    <div className="relative">
      <Handle
        id="in"
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-slate-950 !bg-sky-400"
      />

      <BaseNodeWrapper
        id={id}
        selected={selected}
        accent="sky"
        icon={Icon}
        title={data?.label}
        subtitle={data?.description}
        typeLabel={data?.subtype?.replace('_', ' ') || 'Agent'}
      >
        <div className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-[10px]">
          <span className="truncate font-mono text-sky-300">
            {config.model || 'gemini-2.5-flash'}
          </span>
          <span className="shrink-0 font-mono text-slate-400">
            T={config.temperature ?? 0.4}
          </span>
        </div>
      </BaseNodeWrapper>

      <Handle
        id="tools"
        type="target"
        position={Position.Bottom}
        title="Tool attachment port"
        className="!h-3 !w-3 !border-2 !border-slate-950 !bg-amber-400"
      />

      <Handle
        id="out"
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-slate-950 !bg-sky-400"
      />
    </div>
  );
}

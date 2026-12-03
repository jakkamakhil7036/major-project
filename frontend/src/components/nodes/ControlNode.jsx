import { Handle, Position } from '@xyflow/react';
import { ArrowRightLeft, GitBranch, Split } from 'lucide-react';
import BaseNodeWrapper from './BaseNodeWrapper';

const CONTROL_ICONS = {
  sequential: ArrowRightLeft,
  parallel: Split,
  conditional: GitBranch,
};

export default function ControlNode({ id, data, selected }) {
  const Icon = CONTROL_ICONS[data?.subtype] || GitBranch;
  const config = data?.config || {};

  return (
    <div className="relative">
      <Handle
        id="in"
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-slate-950 !bg-violet-400"
      />

      <BaseNodeWrapper
        id={id}
        selected={selected}
        accent="violet"
        icon={Icon}
        title={data?.label}
        subtitle={config.routingConfig || data?.description}
        typeLabel={`Control • ${config.controlType || data?.subtype}`}
      >
        {data?.subtype === 'conditional' && config.conditionExpression && (
          <div className="truncate rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 font-mono text-[10px] text-violet-300">
            if: {config.conditionExpression}
          </div>
        )}
      </BaseNodeWrapper>

      <Handle
        id="out"
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-slate-950 !bg-violet-400"
      />
    </div>
  );
}

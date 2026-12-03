import { Handle, Position } from '@xyflow/react';
import { LogOut } from 'lucide-react';
import BaseNodeWrapper from './BaseNodeWrapper';

export default function OutputNode({ id, data, selected }) {
  const config = data?.config || {};

  return (
    <div className="relative">
      <Handle
        id="in"
        type="target"
        position={Position.Left}
        className="!h-3 !w-3 !border-2 !border-slate-950 !bg-rose-400"
      />

      <BaseNodeWrapper
        id={id}
        selected={selected}
        accent="rose"
        icon={LogOut}
        title={data?.label}
        subtitle={config.description || data?.description}
        typeLabel="Data Output"
      >
        <div className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-[10px]">
          <span className="truncate font-mono text-rose-300">
            {config.fieldName || 'output'}
          </span>
          <span className="shrink-0 font-mono text-slate-400">
            {config.dataType || 'string'}
          </span>
        </div>
      </BaseNodeWrapper>
    </div>
  );
}

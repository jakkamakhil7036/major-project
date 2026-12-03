import { Handle, Position } from '@xyflow/react';
import { LogIn } from 'lucide-react';
import BaseNodeWrapper from './BaseNodeWrapper';

export default function InputNode({ id, data, selected }) {
  const config = data?.config || {};

  return (
    <div className="relative">
      <BaseNodeWrapper
        id={id}
        selected={selected}
        accent="emerald"
        icon={LogIn}
        title={data?.label}
        subtitle={config.description || data?.description}
        typeLabel="Data Input"
      >
        <div className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-slate-950/70 px-2 py-1 text-[10px]">
          <span className="truncate font-mono text-emerald-300">
            {config.fieldName || 'input'}
          </span>
          <span className="shrink-0 font-mono text-slate-400">
            {config.dataType || 'string'}
          </span>
        </div>
      </BaseNodeWrapper>

      <Handle
        id="out"
        type="source"
        position={Position.Right}
        className="!h-3 !w-3 !border-2 !border-slate-950 !bg-emerald-400"
      />
    </div>
  );
}

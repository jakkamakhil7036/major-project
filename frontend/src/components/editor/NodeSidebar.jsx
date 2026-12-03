import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Bot,
  Calculator,
  Code2,
  Cpu,
  GitBranch,
  Globe,
  GripVertical,
  LogIn,
  LogOut,
  Network,
  Plus,
  Search,
  Split,
} from 'lucide-react';
import { NODE_CATEGORIES } from '../../utils/nodeFactory';

const SUBTYPE_ICONS = {
  llm_agent: Bot,
  coordinator_agent: Network,
  specialist_agent: Cpu,
  calculator: Calculator,
  search_tool: Search,
  python_function: Code2,
  custom_api_tool: Globe,
  sequential: ArrowRightLeft,
  parallel: Split,
  conditional: GitBranch,
  input: LogIn,
  output: LogOut,
};

const CATEGORY_TEXT = {
  sky: 'text-sky-400',
  amber: 'text-amber-400',
  violet: 'text-violet-400',
  emerald: 'text-emerald-400',
};

export default function NodeSidebar({ onQuickAddNode }) {
  const [query, setQuery] = useState('');

  const filteredCategories = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return NODE_CATEGORIES;

    return NODE_CATEGORIES.map((category) => ({
      ...category,
      items: category.items.filter(
        (item) =>
          item.label.toLowerCase().includes(normalized) ||
          item.shortDesc.toLowerCase().includes(normalized) ||
          category.label.toLowerCase().includes(normalized)
      ),
    })).filter((category) => category.items.length > 0);
  }, [query]);

  const handleDragStart = (event, subtype) => {
    event.dataTransfer.setData('application/adk-node-subtype', subtype);
    event.dataTransfer.effectAllowed = 'move';
  };

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-slate-800 bg-slate-950 xl:w-64">
      <div className="border-b border-slate-800 p-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Node Palette
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          Drag onto canvas or click + to add.
        </p>
        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter nodes..."
            className="w-full rounded-md border border-slate-800 bg-slate-900 py-1.5 pl-8 pr-2.5 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-sky-500"
          />
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {filteredCategories.map((category) => (
          <div key={category.id}>
            <div
              className={`mb-2 text-[11px] font-semibold uppercase tracking-wider ${
                CATEGORY_TEXT[category.accent] || 'text-slate-400'
              }`}
            >
              {category.label}
            </div>

            <div className="space-y-1.5">
              {category.items.map((item) => {
                const Icon = SUBTYPE_ICONS[item.subtype] || Bot;
                return (
                  <div
                    key={item.subtype}
                    draggable
                    onDragStart={(e) => handleDragStart(e, item.subtype)}
                    className="group flex cursor-grab items-start justify-between gap-2 rounded-lg border border-slate-800/90 bg-slate-900/70 p-2.5 transition hover:border-slate-700 hover:bg-slate-900 active:cursor-grabbing"
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <GripVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-600 group-hover:text-slate-400" />
                      <Icon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          CATEGORY_TEXT[category.accent] || 'text-slate-300'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-100">
                          {item.label}
                        </div>
                        <div className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-400">
                          {item.shortDesc}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      title={`Add ${item.label} to canvas`}
                      onClick={() => onQuickAddNode(item.subtype)}
                      className="shrink-0 rounded p-1 text-slate-500 transition hover:bg-slate-800 hover:text-slate-100"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

        {filteredCategories.length === 0 && (
          <p className="py-6 text-center text-xs text-slate-500">
            No matching nodes found.
          </p>
        )}
      </div>
    </aside>
  );
}

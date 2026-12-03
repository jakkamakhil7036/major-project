import { ArrowRight, Cpu } from 'lucide-react';

const STAGES = [
  {
    title: 'Authoring',
    subtitle: 'Visual Canvas + Gemini NL',
  },
  {
    title: 'Workflow IR',
    subtitle: 'Canonical Pydantic Schema',
  },
  {
    title: 'Validation',
    subtitle: 'Schema, Graph & Preflight',
  },
  {
    title: 'Compiler',
    subtitle: 'Jinja2 + ADK Adapter',
  },
  {
    title: 'Execution',
    subtitle: 'Local CLI & Cloud Docker',
  },
];

export default function ArchitecturePipelineCard() {
  return (
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-indigo-500/20 bg-indigo-500/10 text-indigo-400">
          <Cpu className="h-4 w-4" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-100">
            Compiler-Driven Architecture Pipeline
          </h2>
          <p className="text-xs text-slate-400">
            Visual graphs and Gemini-generated specifications both compile through ADK Studio Workflow IR.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        {STAGES.map((stage, index) => (
          <div key={stage.title} className="flex flex-1 items-center gap-3">
            <div className="flex-1 rounded-lg border border-slate-800 bg-slate-950/60 p-3.5">
              <div className="text-[11px] font-mono text-sky-400">
                0{index + 1}
              </div>
              <div className="mt-1 text-sm font-medium text-slate-100">
                {stage.title}
              </div>
              <div className="mt-0.5 text-xs text-slate-400">
                {stage.subtitle}
              </div>
            </div>
            {index < STAGES.length - 1 && (
              <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-600 lg:block" />
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

import { ArrowRight, FlaskConical, Lock } from 'lucide-react';
import { EXPERIMENT_CATALOG, type ExperimentId } from '../types/lab';

interface StartScreenProps {
  onSelectExperiment: (id: ExperimentId) => void;
}

export function StartScreen({ onSelectExperiment }: StartScreenProps) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center p-2.5 sm:p-5 md:p-8 bg-slate-900/20 overflow-y-auto">
      <div className="w-full max-w-4xl bg-white/95 border border-slate-200 rounded-2xl shadow-xl p-3.5 sm:p-5 md:p-8 my-auto">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-1.5 pb-2.5 sm:pb-4 md:pb-5 border-b border-slate-200">
          <div>
            <div className="flex items-center gap-2 text-[11px] sm:text-xs font-medium text-slate-500 mb-0.5 sm:mb-1">
              <FlaskConical className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-700 shrink-0" />
              <span>11. osztály · Természettudományi tagozat · Szerves kémia</span>
            </div>
            <h1 className="text-base sm:text-xl md:text-2xl font-bold tracking-tight text-slate-900 text-balance">
              VIRTUÁLIS KÉMIAI LABORATÓRIUM – Halogénszármazékok
            </h1>
          </div>
          <p className="text-xs text-slate-500 shrink-0">
            Válassz kísérletet a megfigyeléshez
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 md:gap-4 mt-3 sm:mt-4 md:mt-5">
          {EXPERIMENT_CATALOG.map((exp) => {
            if (exp.active) {
              return (
                <button
                  key={exp.id}
                  type="button"
                  onClick={() => onSelectExperiment(exp.id)}
                  className="group text-left p-3 sm:p-3.5 md:p-5 rounded-xl bg-slate-50 hover:bg-sky-50/70 border border-slate-300 hover:border-sky-600 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-600 flex flex-col justify-between gap-2 cursor-pointer min-h-[88px] md:min-h-[126px]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-medium text-sky-700 mb-0.5">
                      <span className="font-mono-tabular">{exp.number}. kísérlet</span>
                      <span>Elérhető</span>
                    </div>
                    <h2 className="text-sm sm:text-base md:text-lg font-semibold text-slate-900 group-hover:text-sky-900">
                      {exp.title}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">
                      {exp.subtitle}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/80 text-xs sm:text-sm font-semibold text-sky-700 group-hover:text-sky-800">
                    <span>Laboratórium megnyitása</span>
                    <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </div>
                </button>
              );
            }

            return (
              <div
                key={exp.id}
                aria-disabled="true"
                className="text-left p-3 sm:p-3.5 md:p-5 rounded-xl bg-slate-100/80 border border-slate-200/90 opacity-70 flex flex-col justify-between gap-2 cursor-not-allowed min-h-[88px] md:min-h-[126px]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs font-medium text-slate-400 mb-0.5">
                    <span className="font-mono-tabular">{exp.number}. kísérlet</span>
                    <span className="inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      <span>Később kerül hozzáadásra</span>
                    </span>
                  </div>
                  <h2 className="text-sm sm:text-base md:text-lg font-semibold text-slate-500">
                    {exp.title}
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                    {exp.subtitle}
                  </p>
                </div>
                <div className="pt-1.5 border-t border-slate-200/60 text-[11px] sm:text-xs text-slate-400">
                  Jelenleg inaktív modul
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

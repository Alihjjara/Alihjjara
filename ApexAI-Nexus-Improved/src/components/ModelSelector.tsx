// src/components/ModelSelector.tsx
import { MODELS } from '../config';
import type { ModelId } from '../types';

interface Props {
  selected: ModelId[];
  onChange: (models: ModelId[]) => void;
}

export default function ModelSelector({ selected, onChange }: Props) {
  const toggle = (id: ModelId) => {
    if (selected.includes(id)) {
      if (selected.length > 1) {
        onChange(selected.filter(m => m !== id));
      }
    } else {
      onChange([...selected, id]);
    }
  };

  const isFusion = selected.length >= 2;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between px-1">
        <span className="text-[11px] font-semibold text-white/40 uppercase tracking-wider">
          Model Selection
        </span>
        {isFusion && (
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gradient-to-r from-nexus-600/30 to-purple-600/30 border border-nexus-500/30 text-nexus-300">
            ⚡ FUSION MODE
          </span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {MODELS.map((model) => {
          const isSelected = selected.includes(model.id);
          return (
            <button
              key={model.id}
              onClick={() => toggle(model.id)}
              className={`relative flex items-center gap-2.5 p-2.5 rounded-xl text-left transition-all duration-200 ${
                isSelected
                  ? 'glass-strong ring-1'
                  : 'glass glass-hover opacity-50 hover:opacity-80'
              }`}
              style={isSelected ? { borderColor: `${model.color}55`, boxShadow: `0 0 0 1px ${model.color}33` } : {}}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-base shrink-0"
                style={{ background: isSelected ? `${model.color}22` : 'rgba(255,255,255,0.05)' }}
              >
                {model.icon}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white/90 truncate">{model.name}</div>
                <div className="text-[10px] text-white/35 truncate">{model.description}</div>
              </div>
              {isSelected && (
                <div
                  className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full"
                  style={{ background: model.color, boxShadow: `0 0 6px ${model.color}` }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

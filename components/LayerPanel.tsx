'use client'

const LAYER_COLORS = [
  '#6c63ff', '#4ec9b0', '#f9c74f', '#f94144',
  '#90be6d', '#43aa8b', '#577590', '#f3722c',
]

interface LayerPanelProps {
  layers: string[]
  activeLayer: string | null
  onSelect: (layer: string | null) => void
}

export function LayerPanel({ layers, activeLayer, onSelect }: LayerPanelProps) {
  return (
    <aside className="w-[220px] flex-shrink-0 bg-[#141420] border-r border-[#2a2a3e] flex flex-col overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-[#2a2a3e]">
        <span className="text-[11px] font-semibold uppercase tracking-widest text-gray-400">
          Layers ({layers.length})
        </span>
      </div>

      <div className="flex-1 overflow-y-auto">
        {layers.length === 0 ? (
          <p className="px-3.5 py-4 text-sm text-gray-500">No layers detected</p>
        ) : (
          layers.map((name, i) => {
            const isActive = name === activeLayer
            return (
              <button
                key={name}
                data-testid={`layer-item-${name}`}
                data-active={String(isActive)}
                onClick={() => onSelect(name)}
                className={[
                  'w-full text-left px-3.5 py-2.5 flex items-center gap-2 border-l-[3px] transition-opacity',
                  isActive
                    ? 'border-l-indigo-500 bg-[#1e1e35] opacity-100'
                    : 'border-l-transparent opacity-45 hover:opacity-70',
                ].join(' ')}
              >
                <span
                  className="w-2.5 h-2.5 rounded-sm flex-shrink-0"
                  style={{ backgroundColor: LAYER_COLORS[i % LAYER_COLORS.length] }}
                />
                <span className="text-[13px] font-mono text-gray-200 truncate">{name}</span>
              </button>
            )
          })
        )}
      </div>

      <div className="px-3.5 py-2.5 border-t border-[#2a2a3e]">
        <button
          onClick={() => onSelect(null)}
          className="w-full py-1.5 text-[11px] text-gray-400 border border-[#3a3a5e] rounded hover:border-indigo-500 hover:text-indigo-400 transition-colors"
        >
          Show all layers
        </button>
      </div>
    </aside>
  )
}

import React, { useState } from 'react';

interface FichamentoCustomizerProps {
  fichamentoId: string;
  initialColors: { bgColor: string; textColor: string };
  onSave: (id: string, colors: { bgColor: string; textColor: string }) => void;
  onClose: () => void;
}

export function FichamentoCustomizer({ fichamentoId, initialColors, onSave, onClose }: FichamentoCustomizerProps) {
  const [colors, setColors] = useState(initialColors);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[100]">
      <div className="bg-white p-6 rounded-lg shadow-xl space-y-4 w-80">
        <h2 className="text-lg font-bold">Personalizar Fichamento</h2>
        <div className="space-y-2">
          <label className="block text-sm font-medium">Cor de Fundo:</label>
          <input type="color" value={colors.bgColor} onChange={(e) => setColors(prev => ({ ...prev, bgColor: e.target.value }))} className="w-full h-10" />
        </div>
        <div className="space-y-2">
          <label className="block text-sm font-medium">Cor do Texto:</label>
          <input type="color" value={colors.textColor} onChange={(e) => setColors(prev => ({ ...prev, textColor: e.target.value }))} className="w-full h-10" />
        </div>
        <div className="flex gap-2">
          <button onClick={onClose} className="flex-1 p-2 bg-gray-200 rounded hover:bg-gray-300">Cancelar</button>
          <button onClick={() => onSave(fichamentoId, colors)} className="flex-1 p-2 bg-blue-600 text-white rounded hover:bg-blue-700">Salvar</button>
        </div>
      </div>
    </div>
  );
}

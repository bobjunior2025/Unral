import React, { useState, useEffect } from 'react';

export function ThemeSettings() {
  const [theme, setTheme] = useState({
    font: "'Inter', sans-serif",
    bgColor: '#ffffff',
    textColor: '#1a1a1a',
    bgImage: ''
  });

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
      try {
        const parsedTheme = JSON.parse(savedTheme);
        setTheme(parsedTheme);
        applyTheme(parsedTheme);
      } catch (e) {
        console.error("Failed to parse saved theme:", e);
        localStorage.removeItem('theme');
      }
    }
  }, []);

  const applyTheme = (t: typeof theme) => {
    console.log('Applying theme:', t);
    document.documentElement.style.setProperty('--font-family', t.font);
    document.documentElement.style.setProperty('--bg-color', t.bgColor);
    document.documentElement.style.setProperty('--text-color', t.textColor);
    document.documentElement.style.fontFamily = t.font;
    document.documentElement.style.backgroundColor = t.bgColor;
    document.documentElement.style.color = t.textColor;
    if (t.bgImage) {
      document.body.style.backgroundImage = `url(${t.bgImage})`;
      document.body.style.backgroundSize = 'cover';
    } else {
      document.body.style.backgroundImage = 'none';
    }
  };

  const handleSave = () => {
    console.log('Saving theme:', theme);
    localStorage.setItem('theme', JSON.stringify(theme));
    applyTheme(theme);
    alert('Tema salvo com sucesso!');
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setTheme(prev => ({ ...prev, bgImage: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="p-6 bg-white rounded-2xl border border-[#F0F0F0] shadow-sm space-y-4">
      <h2 className="text-xl font-bold">Personalizar Tema</h2>
      <div className="space-y-2">
        <label className="block text-sm font-medium">Fonte:</label>
        <select value={theme.font} onChange={(e) => setTheme(prev => ({ ...prev, font: e.target.value }))} className="w-full p-2 border rounded">
          <option value="'Inter', sans-serif">Inter</option>
          <option value="'Roboto', sans-serif">Roboto</option>
          <option value="'Open Sans', sans-serif">Open Sans</option>
        </select>
      </div>
      <div className="space-y-2">
        <label className="block text-sm font-medium">Cor de Fundo:</label>
        <input type="color" value={theme.bgColor} onChange={(e) => setTheme(prev => ({ ...prev, bgColor: e.target.value }))} className="w-full h-10" />
      </div>
      <div className="space-y-2">
        <label className="block text-sm font-medium">Cor do Texto:</label>
        <input type="color" value={theme.textColor} onChange={(e) => setTheme(prev => ({ ...prev, textColor: e.target.value }))} className="w-full h-10" />
      </div>
      <div className="space-y-2">
        <label className="block text-sm font-medium">Imagem de Fundo:</label>
        <input type="file" accept="image/*" onChange={handleImageUpload} className="w-full" />
      </div>
      <button onClick={handleSave} className="w-full p-2 bg-blue-600 text-white rounded hover:bg-blue-700">
        Salvar Alterações
      </button>
    </div>
  );
}

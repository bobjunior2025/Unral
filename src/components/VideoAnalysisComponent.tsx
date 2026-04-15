import React, { useState, useRef } from 'react';
import { Loader2, Video, Upload, Languages, FileText, Globe } from 'lucide-react';
import { processVideo } from '../services/aiService';

export function VideoAnalysisComponent() {
  const [videoUrl, setVideoUrl] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [analysis, setAnalysis] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [targetLanguage, setTargetLanguage] = useState('Português');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const languages = [
    'Português', 'Inglês', 'Espanhol', 'Francês', 'Alemão', 'Italiano', 'Japonês', 'Chinês', 'Russo'
  ];

  const handleProcess = async (action: 'analyze' | 'transcribe' | 'translate') => {
    if (!videoUrl && !videoFile) {
      alert('Por favor, insira um link ou faça upload de um vídeo.');
      return;
    }
    
    setIsLoading(true);
    try {
      let fileBase64 = '';
      if (videoFile) {
        const reader = new FileReader();
        fileBase64 = await new Promise((resolve) => {
          reader.onload = () => {
            const base64 = (reader.result as string).split(',')[1];
            resolve(base64);
          };
          reader.readAsDataURL(videoFile);
        });
      }

      const result = await processVideo(
        videoFile || undefined,
        fileBase64 || undefined,
        videoUrl || undefined,
        action,
        targetLanguage
      );
      setAnalysis(result);
    } catch (e) {
      console.error(e);
      alert('Erro ao processar vídeo.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setVideoFile(e.target.files[0]);
      setVideoUrl(''); // Clear URL if file is selected
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto bg-white min-h-screen">
      <div className="p-8 bg-white border border-gray-200 rounded-2xl shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <Video className="text-blue-600 w-7 h-7" /> 
            Análise e Tradução de Vídeos
          </h2>
        </div>
        
        <p className="text-gray-600">
          Faça upload de um vídeo ou cole um link para análise, transcrição ou tradução automática.
        </p>

        <div className="space-y-4">
          {/* URL Input */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-gray-700">Link do Vídeo</label>
            <div className="flex gap-2">
              <input 
                className="flex-1 p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                placeholder="Link do YouTube ou URL do vídeo..."
                value={videoUrl}
                onChange={e => {
                  setVideoUrl(e.target.value);
                  setVideoFile(null); // Clear file if URL is entered
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="h-px bg-gray-100 flex-1"></div>
            <span className="text-xs font-bold text-gray-400 uppercase tracking-widest">OU</span>
            <div className="h-px bg-gray-100 flex-1"></div>
          </div>

          {/* File Upload */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-gray-700">Upload de Arquivo</label>
            <div 
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                videoFile ? 'border-blue-500 bg-blue-50' : 'border-gray-200 hover:border-blue-400 hover:bg-gray-50'
              }`}
            >
              <input 
                type="file" 
                ref={fileInputRef}
                onChange={handleFileChange}
                accept="video/*"
                className="hidden"
              />
              <Upload className={`w-8 h-8 ${videoFile ? 'text-blue-600' : 'text-gray-400'}`} />
              <span className={`text-sm font-medium ${videoFile ? 'text-blue-700' : 'text-gray-500'}`}>
                {videoFile ? videoFile.name : 'Clique para selecionar um vídeo'}
              </span>
              {videoFile && (
                <button 
                  onClick={(e) => { e.stopPropagation(); setVideoFile(null); }}
                  className="text-xs text-red-500 hover:underline mt-1"
                >
                  Remover arquivo
                </button>
              )}
            </div>
          </div>

          {/* Language Selection */}
          <div className="space-y-2">
            <label className="text-sm font-semibold text-gray-700 flex items-center gap-2">
              <Globe className="w-4 h-4 text-gray-500" /> Idioma de Destino (para tradução)
            </label>
            <select 
              value={targetLanguage}
              onChange={(e) => setTargetLanguage(e.target.value)}
              className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            >
              {languages.map(lang => (
                <option key={lang} value={lang}>{lang}</option>
              ))}
            </select>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4">
            <button 
              onClick={() => handleProcess('analyze')}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-blue-700 transition disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="animate-spin w-5 h-5" /> : <Video className="w-5 h-5" />}
              Analisar
            </button>
            <button 
              onClick={() => handleProcess('transcribe')}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 bg-emerald-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-emerald-700 transition disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="animate-spin w-5 h-5" /> : <FileText className="w-5 h-5" />}
              Transcrever
            </button>
            <button 
              onClick={() => handleProcess('translate')}
              disabled={isLoading}
              className="flex items-center justify-center gap-2 bg-violet-600 text-white px-4 py-3 rounded-xl font-bold hover:bg-violet-700 transition disabled:opacity-50"
            >
              {isLoading ? <Loader2 className="animate-spin w-5 h-5" /> : <Languages className="w-5 h-5" />}
              Traduzir
            </button>
          </div>
        </div>
      </div>

      {analysis && (
        <div className="p-8 bg-white border border-gray-200 rounded-2xl shadow-sm space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <h3 className="font-bold text-xl text-gray-800">Resultado</h3>
            <button 
              onClick={() => {
                navigator.clipboard.writeText(analysis);
                alert('Copiado para a área de transferência!');
              }}
              className="text-sm text-blue-600 font-semibold hover:underline"
            >
              Copiar Texto
            </button>
          </div>
          <div className="text-gray-700 leading-relaxed whitespace-pre-wrap text-justify">
            {analysis}
          </div>
        </div>
      )}
    </div>
  );
}

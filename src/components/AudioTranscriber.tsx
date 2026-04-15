import React, { useState } from 'react';
import { Upload, Loader2, Copy, Save, Check, BrainCircuit } from 'lucide-react';
import { transcribeAudio, analyzeTranscription } from '../services/aiService';
import { Fichamento } from '../types';

interface AudioTranscriberProps {
  onSave: (fichamento: Fichamento) => void;
}

export function AudioTranscriber({ onSave }: AudioTranscriberProps) {
  const [file, setFile] = useState<File | null>(null);
  const [transcription, setTranscription] = useState<string>('');
  const [analysis, setAnalysis] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isCopied, setIsCopied] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleTranscribe = async () => {
    if (!file) return;
    setIsLoading(true);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve) => {
        reader.onload = () => {
          const base64 = (reader.result as string).split(',')[1];
          resolve(base64);
        };
        reader.readAsDataURL(file);
      });

      const text = await transcribeAudio(file, base64);
      setTranscription(text);
      setAnalysis('');
    } catch (error) {
      console.error('Erro na transcrição:', error);
      alert('Ocorreu um erro ao transcrever o áudio.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnalyze = async () => {
    if (!transcription) return;
    setIsAnalyzing(true);
    try {
      const result = await analyzeTranscription(transcription);
      setAnalysis(result);
    } catch (error) {
      console.error('Erro na análise:', error);
      alert('Ocorreu um erro ao analisar a transcrição.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSave = () => {
    const newFichamento: Fichamento = {
      id: crypto.randomUUID(),
      title: file?.name || 'Nova Transcrição',
      type: 'Transcrição',
      reference: {
        author: 'Desconhecido',
        title: file?.name || 'Transcrição',
        year: new Date().getFullYear().toString(),
      },
      theme: '',
      mainIdeas: [],
      contentSummary: transcription + (analysis ? `\n\nAnálise:\n${analysis}` : ''),
      citations: [],
      criticalComments: '',
      keywords: [],
      pagesFichadas: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isFavorite: false,
      transcriptionContent: transcription,
    };
    onSave(newFichamento);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(transcription + (analysis ? `\n\nAnálise:\n${analysis}` : ''));
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div className="p-6 bg-white rounded-2xl border border-[#F0F0F0] shadow-sm space-y-6">
      <h2 className="text-2xl font-bold text-gray-900">Transcrição de Áudio</h2>
      
      <div className="space-y-4">
        <input 
          type="file" 
          accept="audio/mp3,audio/*" 
          onChange={handleFileChange}
          className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
        />
        <button 
          onClick={handleTranscribe}
          disabled={!file || isLoading}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300"
        >
          {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
          {isLoading ? 'Transcrevendo...' : 'Transcrever Áudio'}
        </button>
      </div>

      {transcription && (
        <div className="space-y-4">
          <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 min-h-[200px] whitespace-pre-wrap">
            <h3 className="font-semibold mb-2">Transcrição:</h3>
            {transcription}
          </div>
          
          <button 
            onClick={handleAnalyze}
            disabled={isAnalyzing}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:bg-gray-300"
          >
            {isAnalyzing ? <Loader2 className="w-5 h-5 animate-spin" /> : <BrainCircuit className="w-5 h-5" />}
            {isAnalyzing ? 'Analisando...' : 'Analisar Conteúdo'}
          </button>

          {analysis && (
            <div className="p-4 bg-purple-50 rounded-lg border border-purple-200 min-h-[100px] whitespace-pre-wrap">
              <h3 className="font-semibold mb-2">Análise:</h3>
              {analysis}
            </div>
          )}

          <div className="flex gap-2">
            <button 
              onClick={handleCopy}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
            >
              {isCopied ? <Check className="w-5 h-5" /> : <Copy className="w-5 h-5" />}
              {isCopied ? 'Copiado!' : 'Copiar'}
            </button>
            <button 
              onClick={handleSave}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
            >
              <Save className="w-5 h-5" />
              Salvar Transcrição
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

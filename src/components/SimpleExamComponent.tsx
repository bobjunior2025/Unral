import React, { useState, useEffect } from 'react';
import { Loader2, Send, CheckCircle2, XCircle, RefreshCw, Upload, FileText } from 'lucide-react';
import { generateSimpleQuestion, correctExamAnswer, chatWithAI, evaluateUserKnowledge } from '../services/aiService';
import { Question } from '../types';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import mammoth from 'mammoth';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export function SimpleExamComponent({ bookContent: initialBookContent }: { bookContent: string }) {
  const [bookContent, setBookContent] = useState(initialBookContent);
  const [question, setQuestion] = useState<Question | null>(null);
  const [feedback, setFeedback] = useState<{ isCorrect: boolean; explanation: string } | null>(null);
  const [chat, setChat] = useState<{ sender: 'ai' | 'user'; text: string }[]>([]);
  const [progress, setProgress] = useState(0);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [askedQuestions, setAskedQuestions] = useState<string[]>([]);
  const [evaluation, setEvaluation] = useState<string | null>(null);

  const [tempContent, setTempContent] = useState('');

  const handleFileUpload = async (file: File) => {
    setIsLoading(true);
    console.log('Iniciando upload de:', file.name, 'Tipo:', file.type);
    const fileNameLower = file.name.toLowerCase();
    try {
      let textContent = '';
      if (fileNameLower.endsWith('.docx')) {
        console.log('Processando DOCX...');
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        textContent = result.value;
      } else if (fileNameLower.endsWith('.txt')) {
        console.log('Processando TXT...');
        textContent = await file.text();
      } else if (fileNameLower.endsWith('.pdf')) {
        console.log('Processando PDF...');
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
        let text = '';
        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const content = await page.getTextContent();
          text += content.items.map((item: any) => item.str).join(' ');
        }
        textContent = text;
      } else {
        throw new Error(`Formato não suportado: ${file.name}`);
      }
      console.log('Conteúdo extraído com sucesso, tamanho:', textContent.length);
      if (textContent.trim().length === 0) {
        console.warn('Conteúdo extraído está vazio. Nome do arquivo:', file.name, 'Tipo:', file.type);
        throw new Error('O arquivo parece estar vazio ou não foi possível extrair texto.');
      }
      setBookContent(textContent);
    } catch (e) {
      console.error('Erro detalhado no upload:', e);
      let errorMessage = 'Erro ao ler arquivo: ' + (e instanceof Error ? e.message : String(e));
      if (fileNameLower.endsWith('.pdf')) {
        errorMessage += '\n\nDica: Se o seu PDF for uma imagem digitalizada (scaneada), o sistema não conseguirá extrair o texto automaticamente. Tente converter para um PDF com texto selecionável ou use um arquivo .txt/.docx.';
      }
      alert(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const loadQuestion = async () => {
    if (!bookContent) return;
    setIsLoading(true);
    setFeedback(null);
    try {
      const q = await generateSimpleQuestion(bookContent, askedQuestions);
      setQuestion(q);
      setAskedQuestions(prev => [...prev, q.text]);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAnswer = async (selectedAnswer: string) => {
    if (!question) return;
    setIsLoading(true);
    try {
      const result = await correctExamAnswer(question, selectedAnswer);
      setFeedback(result);
      if (result.isCorrect) setScore(s => s + 1);
      setProgress(p => p + 1);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleNext = async () => {
    if (progress >= 10) {
      setFinished(true);
      setIsLoading(true);
      try {
        const evalText = await evaluateUserKnowledge(bookContent, chat, score, 10);
        setEvaluation(evalText);
      } catch (e) {
        console.error(e);
      } finally {
        setIsLoading(false);
      }
    } else {
      loadQuestion();
    }
  };

  const handleChat = async () => {
    if (!chatInput) return;
    const userMsg = chatInput;
    setChat(c => [...c, { sender: 'user', text: userMsg }]);
    setChatInput('');
    setIsLoading(true);
    try {
      const response = await chatWithAI(userMsg, question?.text || '', bookContent);
      setChat(c => [...c, { sender: 'ai', text: response }]);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-2xl mx-auto bg-gray-50 min-h-screen">
      {!bookContent && (
        <div className="p-6 bg-white border border-gray-200 rounded-xl shadow-sm text-center space-y-3">
          <FileText className="w-10 h-10 mx-auto text-blue-500" />
          <h2 className="text-xl font-bold">Sistema de Provas</h2>
          <p className="text-sm text-gray-600">Carregue um arquivo ou cole o conteúdo.</p>
          <input 
            type="file" 
            className="hidden" 
            id="file-upload"
            accept=".pdf,.docx,.txt"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
          />
          <label htmlFor="file-upload" className="cursor-pointer inline-block bg-blue-600 text-white px-4 py-1.5 rounded-full text-sm font-medium hover:bg-blue-700 transition">Selecionar Arquivo</label>
          <textarea 
            className="w-full h-24 p-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            placeholder="Ou cole o conteúdo aqui..."
            value={tempContent}
            onChange={e => setTempContent(e.target.value)}
          />
          <button 
            onClick={() => setBookContent(tempContent)}
            className="w-full bg-black text-white py-2 rounded-lg text-sm font-bold hover:bg-gray-800 transition"
          >
            Gerar Prova
          </button>
        </div>
      )}

      {bookContent && (
        <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm">
          <button onClick={() => { setBookContent(''); setFinished(false); setScore(0); setProgress(0); setAskedQuestions([]); }} className="text-sm text-gray-600 hover:text-gray-800">
            ← Voltar e Gerar Outra
          </button>
        </div>
      )}

      {bookContent && !finished && (
        <>
          <div className="flex justify-between items-center bg-white p-4 rounded-xl shadow-sm">
            <h2 className="text-lg font-bold">Questão {progress + 1} / 10</h2>
            <div className="flex items-center gap-4">
              <button onClick={loadQuestion} className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800">
                <RefreshCw className="w-4 h-4" /> Nova Prova
              </button>
              <p className="font-bold">Pontuação: {score}</p>
            </div>
          </div>

          {isLoading ? (
            <div className="flex justify-center p-10"><Loader2 className="animate-spin w-8 h-8 text-blue-600" /></div>
          ) : question ? (
            <div className="space-y-4 bg-white p-6 rounded-xl shadow-sm">
              <p className="text-lg font-medium">{question.text}</p>
              <div className="space-y-2">
                {question.options?.map(opt => (
                  <button 
                    key={opt}
                    onClick={() => handleAnswer(opt)}
                    disabled={!!feedback}
                    className="w-full text-left p-4 border border-gray-200 rounded-lg hover:bg-blue-50 transition"
                  >
                    {opt}
                  </button>
                ))}
              </div>
              {feedback && (
                <div className={`p-4 rounded-lg ${feedback.isCorrect ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                  <div className="flex items-center gap-2 font-bold">
                    {feedback.isCorrect ? <CheckCircle2 className="text-green-600" /> : <XCircle className="text-red-600" />}
                    {feedback.isCorrect ? 'Correto!' : 'Incorreto!'}
                  </div>
                  <p className="text-sm mt-2 text-gray-700">{feedback.explanation}</p>
                  <button onClick={handleNext} className="mt-4 px-6 py-2 bg-black text-white rounded-full font-bold hover:bg-gray-800 transition">Próxima Questão</button>
                </div>
              )}
            </div>
          ) : null}

          <div className="bg-white p-6 rounded-xl shadow-sm space-y-4">
            <h3 className="font-bold text-lg">Chat com IA</h3>
            <div className="h-40 overflow-y-auto border border-gray-200 p-3 rounded-lg bg-gray-50 space-y-2">
              {chat.map((m, i) => (
                <p key={i} className={`text-sm p-2 rounded-lg ${m.sender === 'user' ? 'bg-blue-100 text-blue-800 ml-auto max-w-[80%]' : 'bg-gray-200 text-gray-800 mr-auto max-w-[80%]'}`}>
                  {m.text}
                </p>
              ))}
            </div>
            <div className="flex gap-2">
              <input 
                value={chatInput} 
                onChange={e => setChatInput(e.target.value)}
                className="flex-1 border border-gray-300 p-2 rounded-lg outline-none focus:ring-2 focus:ring-blue-500"
                placeholder="Dúvidas sobre a questão?"
                onKeyPress={e => e.key === 'Enter' && handleChat()}
              />
              <button onClick={handleChat} className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"><Send className="w-4 h-4" /></button>
            </div>
          </div>
        </>
      )}
      
      {finished && (
        <div className="bg-white p-8 rounded-xl shadow-sm text-center space-y-4">
          <h2 className="text-2xl font-bold">Prova Finalizada!</h2>
          <p className="text-xl">Sua pontuação: {score} / 10</p>
          {isLoading ? (
            <div className="flex justify-center p-10"><Loader2 className="animate-spin w-8 h-8 text-blue-600" /></div>
          ) : (
            <div className="text-left bg-gray-50 p-4 rounded-lg">
              <h3 className="font-bold mb-2">Avaliação da IA:</h3>
              <p className="text-gray-700 whitespace-pre-wrap">{evaluation}</p>
            </div>
          )}
          <button onClick={() => window.location.reload()} className="bg-blue-600 text-white px-6 py-2 rounded-full font-bold hover:bg-blue-700 transition">Reiniciar</button>
        </div>
      )}
    </div>
  );
}

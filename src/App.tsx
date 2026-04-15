import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

import React, { useState, useEffect, useMemo } from 'react';
import { 
  BookOpen, 
  Plus, 
  Search, 
  FileText, 
  Quote, 
  Trash2, 
  Save, 
  ChevronRight, 
  Star, 
  Clock, 
  Tag, 
  ArrowLeft,
  Download,
  MoreVertical,
  BookMarked,
  Filter,
  Menu,
  X,
  Sparkles,
  Upload,
  Loader2,
  CheckCircle2,
  FileDown,
  GraduationCap,
  User,
  ShieldCheck,
  Zap,
  Percent,
  Network,
  Mic,
  Settings
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import mammoth from 'mammoth';
import * as d3 from 'd3';
import { summarizeDocument, summarizeBook, generateAcademicWork, detectAI, humanizeText, generateMindMap, generateExamQuestions, correctExamAnswer } from './services/aiService';
import { Fichamento, Citation, Reference, FichamentoType, MindMapNode, Question, ExamLevel } from './types';
import { cn } from './lib/utils';
import { TranscriptionComponent } from './components/TranscriptionComponent';
import { AudioTranscriptionTab } from './components/AudioTranscriptionTab';
import { FichamentoCustomizer } from './components/FichamentoCustomizer';
import { SimpleExamComponent } from './components/SimpleExamComponent';
import { VideoAnalysisComponent } from './components/VideoAnalysisComponent';
import { ThemeSettings } from './components/ThemeSettings';

const STORAGE_KEY = 'academic_summaries_v2';

function MindMapRenderer({ data }: { data: MindMapNode }) {
  console.log("MindMapRenderer rendered with data:", data);
  const svgRef = React.useRef<SVGSVGElement>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    console.log("MindMapRenderer data:", data);
    if (!svgRef.current || !data) {
      console.log("MindMapRenderer: svgRef or data missing");
      return;
    }
    
    try {
      const width = 1600;
      const height = 1000;
      const margin = { top: 50, right: 300, bottom: 50, left: 150 };

      const svg = d3.select(svgRef.current);
      svg.selectAll("*").remove();

      const g = svg.append("g")
        .attr("transform", `translate(${margin.left},${margin.top})`);

      const tree = d3.tree<MindMapNode>().size([height - margin.top - margin.bottom, width - margin.left - margin.right]);
      const root = d3.hierarchy(data);
      tree(root);

      // Links
      g.selectAll(".link")
        .data(root.links())
        .enter().append("path")
        .attr("class", "link")
        .attr("fill", "none")
        .attr("stroke", "#E5E5E5")
        .attr("stroke-width", 2)
        .attr("d", d3.linkHorizontal<any, any>()
          .x(d => d.y)
          .y(d => d.x));

      // Nodes
      const node = g.selectAll(".node")
        .data(root.descendants())
        .enter().append("g")
        .attr("class", d => "node" + (d.children ? " node--internal" : " node--leaf"))
        .attr("transform", d => `translate(${d.y},${d.x})`);

      node.append("circle")
        .attr("r", d => d.depth === 0 ? 8 : 5)
        .attr("fill", d => d.depth === 0 ? "#1A1A1A" : (d.depth === 1 ? "#3B82F6" : "#94A3B8"));

      node.append("text")
        .attr("dy", ".35em")
        .attr("x", d => d.children ? -12 : 12)
        .style("text-anchor", d => d.children ? "end" : "start")
        .style("font-size", d => d.depth === 0 ? "14px" : "12px")
        .style("font-weight", d => d.depth === 0 ? "bold" : "normal")
        .style("font-family", "Inter, sans-serif")
        .text(d => d.data.text)
        .clone(true).lower()
        .attr("stroke", "white")
        .attr("stroke-width", 3);
    } catch (error) {
      console.error("MindMapRenderer error:", error);
    }

  }, [data]);

  const exportToJPG = async () => {
    if (!svgRef.current) return;
    setIsExporting(true);
    try {
      const canvas = await html2canvas(svgRef.current.parentElement!, {
        backgroundColor: '#ffffff',
        ignoreElements: (element) => element.tagName === 'BUTTON'
      });
      const dataUrl = canvas.toDataURL('image/jpeg', 1.0);
      const link = document.createElement('a');
      link.download = `mapa-mental.jpg`;
      link.href = dataUrl;
      link.click();
    } catch (error) {
      console.error('Erro ao exportar para JPG:', error);
      alert('Ocorreu um erro ao exportar para JPG.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="w-full overflow-x-auto bg-white rounded-2xl border border-[#F0F0F0] p-4 shadow-sm relative">
      <button 
        onClick={exportToJPG}
        disabled={isExporting}
        className="absolute top-2 right-2 p-2 bg-white border border-gray-200 rounded-full hover:bg-gray-50 z-10"
        title="Exportar como JPG"
      >
        <Download className="w-4 h-4 text-gray-600" />
      </button>
      <svg ref={svgRef} width="1600" height="1000" viewBox="0 0 1600 1000" className="mx-auto" />
    </div>
  );
}

function PDFTemplate({ fichamento }: { fichamento: Fichamento }) {
  console.log("PDFTemplate fichamento:", fichamento);
  if (fichamento.type === 'Mapa Mental' && fichamento.mindMapData) {
    return (
      <div 
        id="pdf-template-inner"
        className="p-16 font-sans" 
        style={{ 
          width: '1600px', 
          minHeight: '1000px',
          color: '#1a1a1a',
          backgroundColor: '#ffffff'
        }}
      >
        <h1 className="text-4xl font-bold mb-10 text-center" style={{ color: '#000000' }}>{fichamento.title}</h1>
        <div className="border-t mb-12" style={{ borderColor: '#e5e7eb' }}></div>
        <MindMapRenderer data={fichamento.mindMapData} />
        {fichamento.keywords.length > 0 && (
          <section className="mt-16 pt-8 border-t" style={{ borderTopColor: '#f3f4f6' }}>
            <p className="text-sm font-bold uppercase tracking-widest mb-3" style={{ color: '#9ca3af' }}>Palavras-chave</p>
            <div className="flex flex-wrap gap-3">
              {fichamento.keywords.map((word, i) => (
                <span key={i} className="text-sm" style={{ color: '#4b5563' }}>#{word}</span>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  if (fichamento.type === 'Trabalho Acadêmico' && fichamento.academicStructure) {
    const s = fichamento.academicStructure;
    return (
      <div 
        id="pdf-template-inner"
        className="p-16 font-sans" 
        style={{ 
          width: '800px', 
          minHeight: '1120px',
          color: '#1a1a1a',
          backgroundColor: '#ffffff'
        }}
      >
        <h1 className="text-4xl font-bold mb-10 text-center" style={{ color: '#000000' }}>{fichamento.title}</h1>
        
        <div className="space-y-3 mb-10 text-lg text-center">
          <p><span className="font-semibold">Autor:</span> {fichamento.reference.author}</p>
          <p className="text-sm text-gray-500">Trabalho Gerado por IA • {new Date(fichamento.createdAt).toLocaleDateString('pt-BR')}</p>
        </div>

        <div className="border-t mb-12" style={{ borderColor: '#e5e7eb' }}></div>

        {s.introduction && (
          <section className="mb-12">
            <h2 className="text-2xl font-bold mb-6 uppercase tracking-tight pb-2 inline-block" style={{ color: '#000000', borderBottom: '2px solid #000000' }}>INTRODUÇÃO</h2>
            <div className="text-lg leading-relaxed whitespace-pre-wrap text-justify" style={{ color: '#1f2937' }}>
              {s.introduction}
            </div>
          </section>
        )}

        {s.development && (
          <section className="mb-12">
            <h2 className="text-2xl font-bold mb-6 uppercase tracking-tight pb-2 inline-block" style={{ color: '#000000', borderBottom: '2px solid #000000' }}>DESENVOLVIMENTO</h2>
            <div className="text-lg leading-relaxed whitespace-pre-wrap text-justify" style={{ color: '#1f2937' }}>
              {s.development}
            </div>
          </section>
        )}

        {s.sections && s.sections.length > 0 && s.sections.map((section, i) => (
          <section key={i} className="mb-12">
            <h2 className="text-2xl font-bold mb-6 uppercase tracking-tight pb-2 inline-block" style={{ color: '#000000', borderBottom: '2px solid #000000' }}>{section.title.toUpperCase()}</h2>
            <div className="text-lg leading-relaxed whitespace-pre-wrap text-justify" style={{ color: '#1f2937' }}>
              {section.content}
            </div>
          </section>
        ))}

        {s.conclusion && (
          <section className="mb-12">
            <h2 className="text-2xl font-bold mb-6 uppercase tracking-tight pb-2 inline-block" style={{ color: '#000000', borderBottom: '2px solid #000000' }}>CONCLUSÃO</h2>
            <div className="text-lg leading-relaxed whitespace-pre-wrap text-justify" style={{ color: '#1f2937' }}>
              {s.conclusion}
            </div>
          </section>
        )}

        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-6 uppercase tracking-tight pb-2 inline-block" style={{ color: '#000000', borderBottom: '2px solid #000000' }}>REFERÊNCIAS</h2>
          <div className="space-y-4">
            {s.references.map((ref, i) => (
              <p key={i} className="text-sm font-serif leading-relaxed" style={{ color: '#1f2937' }}>
                {ref}
              </p>
            ))}
          </div>
        </section>

        {fichamento.keywords.length > 0 && (
          <section className="mt-16 pt-8 border-t" style={{ borderTopColor: '#f3f4f6' }}>
            <p className="text-sm font-bold uppercase tracking-widest mb-3" style={{ color: '#9ca3af' }}>Palavras-chave</p>
            <div className="flex flex-wrap gap-3">
              {fichamento.keywords.map((word, i) => (
                <span key={i} className="text-sm" style={{ color: '#4b5563' }}>#{word}</span>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div 
      id="pdf-template-inner"
      className="p-16 font-sans" 
      style={{ 
        width: '800px', 
        minHeight: '1120px',
        color: '#1a1a1a',
        backgroundColor: '#ffffff'
      }}
    >
      <style>{`
        #pdf-export-content * {
          color: inherit !important;
          border-color: #e5e5e5 !important;
          font-family: 'Inter', sans-serif !important;
        }
        #pdf-export-content h1 { color: #000000 !important; }
        #pdf-export-content h2 { color: #000000 !important; border-bottom-color: #000000 !important; }
        #pdf-export-content .text-gray-500, 
        #pdf-export-content .text-gray-600 { color: #6b7280 !important; }
        #pdf-export-content .text-gray-800 { color: #1f2937 !important; }
        #pdf-export-content .bg-white { background-color: #ffffff !important; }
        #pdf-export-content .border-gray-200 { border-color: #e5e7eb !important; }
        #pdf-export-content .border-gray-100 { border-color: #f3f4f6 !important; }
      `}</style>
      <h1 className="text-4xl font-bold mb-10" style={{ color: '#000000' }}>{fichamento.title}</h1>
      
      <div className="space-y-3 mb-10 text-lg">
        <p><span className="font-semibold" style={{ color: '#4b5563' }}>Autor:</span> {fichamento.reference.author}</p>
        <p className="leading-relaxed">
          <span className="font-semibold" style={{ color: '#4b5563' }}>Referência:</span> {fichamento.reference.author.toUpperCase()}. 
          <span className="font-bold"> {fichamento.reference.title}</span>. 
          {fichamento.reference.edition && ` ${fichamento.reference.edition}. `}
          {fichamento.reference.city && ` ${fichamento.reference.city}: `}
          {fichamento.reference.publisher && ` ${fichamento.reference.publisher}, `}
          {fichamento.reference.year}.
        </p>
      </div>

      <div className="border-t mb-12" style={{ borderColor: '#e5e7eb' }}></div>

      <section className="mb-12">
        <h2 className="text-2xl font-bold mb-6 uppercase tracking-tight pb-2 inline-block" style={{ color: '#000000', borderBottom: '2px solid #000000' }}>1. RESUMO / CONTEÚDO</h2>
        {fichamento.theme && (
          <p className="text-lg font-semibold italic mb-4" style={{ color: '#374151' }}>"{fichamento.theme}"</p>
        )}
        <div className="text-lg leading-relaxed whitespace-pre-wrap text-justify" style={{ color: '#1f2937' }}>
          {fichamento.contentSummary || 'Sem resumo.'}
        </div>
        {fichamento.mainIdeas.length > 0 && (
          <div className="mt-6">
            <h3 className="text-sm font-bold uppercase mb-3" style={{ color: '#6b7280' }}>Principais Ideias:</h3>
            <ul className="list-disc list-inside space-y-2 text-lg" style={{ color: '#1f2937' }}>
              {fichamento.mainIdeas.map((idea, i) => (
                <li key={i}>{idea}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold mb-6 uppercase tracking-tight pb-2 inline-block" style={{ color: '#000000', borderBottom: '2px solid #000000' }}>2. CITAÇÕES CHAVE</h2>
        <div className="space-y-8">
          {fichamento.citations.length === 0 ? (
            <p className="italic" style={{ color: '#9ca3af' }}>Nenhuma citação registrada.</p>
          ) : (
            fichamento.citations.map((citation) => (
              <div key={citation.id} className="text-lg leading-relaxed italic border-l-4 pl-6" style={{ color: '#1f2937', borderLeftColor: '#f3f4f6' }}>
                "{citation.text}" 
                <div className="mt-2 text-sm font-bold uppercase tracking-wider" style={{ color: '#6b7280' }}>
                  {citation.authorYear && <span>{citation.authorYear}</span>}
                  {citation.page && <span> • Pág. {citation.page}</span>}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section className="mb-12">
        <h2 className="text-2xl font-bold mb-6 uppercase tracking-tight pb-2 inline-block" style={{ color: '#000000', borderBottom: '2px solid #000000' }}>3. ANÁLISE CRÍTICA</h2>
        <div className="text-lg leading-relaxed whitespace-pre-wrap text-justify" style={{ color: '#1f2937' }}>
          {fichamento.criticalComments || 'Nenhum comentário crítico.'}
        </div>
      </section>

      {fichamento.reasoning && (
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-6 uppercase tracking-tight pb-2 inline-block" style={{ color: '#000000', borderBottom: '2px solid #000000' }}>4. RACIOCÍNIOS E PENSAMENTOS</h2>
          <div className="text-lg leading-relaxed whitespace-pre-wrap text-justify italic" style={{ color: '#1f2937' }}>
            {fichamento.reasoning}
          </div>
        </section>
      )}

      {fichamento.classQuestions && fichamento.classQuestions.length > 0 && (
        <section className="mb-12">
          <h2 className="text-2xl font-bold mb-6 uppercase tracking-tight pb-2 inline-block" style={{ color: '#000000', borderBottom: '2px solid #000000' }}>5. PERGUNTAS PARA O PROFESSOR</h2>
          <ul className="list-disc list-inside space-y-4 text-lg" style={{ color: '#1f2937' }}>
            {fichamento.classQuestions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </section>
      )}

      {fichamento.keywords.length > 0 && (
        <section className="mt-16 pt-8 border-t" style={{ borderTopColor: '#f3f4f6' }}>
          <p className="text-sm font-bold uppercase tracking-widest mb-3" style={{ color: '#9ca3af' }}>Palavras-chave</p>
          <div className="flex flex-wrap gap-3">
            {fichamento.keywords.map((word, i) => (
              <span key={i} className="text-sm" style={{ color: '#4b5563' }}>#{word}</span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function App() {
  const [fichamentos, setFichamentos] = useState<Fichamento[]>([]);
  const [fichamentoCustomizations, setFichamentoCustomizations] = useState<Record<string, {bgColor: string, textColor: string}>>({});
  const [customizingId, setCustomizingId] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem('fichamentoCustomizations');
    if (saved) {
      try {
        setFichamentoCustomizations(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse fichamentoCustomizations:", e);
      }
    }
    
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
      try {
        const t = JSON.parse(savedTheme);
        document.documentElement.style.setProperty('--font-family', t.font);
        document.documentElement.style.setProperty('--bg-color', t.bgColor);
        document.documentElement.style.setProperty('--text-color', t.textColor);
        document.documentElement.style.fontFamily = t.font;
        document.documentElement.style.backgroundColor = t.bgColor;
        document.documentElement.style.color = t.textColor;
        if (t.bgImage) {
          document.body.style.backgroundImage = `url(${t.bgImage})`;
          document.body.style.backgroundSize = 'cover';
        }
      } catch (e) {
        console.error("Failed to parse saved theme:", e);
      }
    }
  }, []);

  const saveCustomization = (id: string, custom: {bgColor: string, textColor: string}) => {
    const newCustoms = { ...fichamentoCustomizations, [id]: custom };
    setFichamentoCustomizations(newCustoms);
    localStorage.setItem('fichamentoCustomizations', JSON.stringify(newCustoms));
    setCustomizingId(null);
  };
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'favorites' | 'recent' | 'exams' | 'transcription' | 'video-analysis' | 'settings'>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [isBookSummaryModalOpen, setIsBookSummaryModalOpen] = useState(false);
  const [bookInput, setBookInput] = useState<{ title: string; author: string; file: File | null }>({ title: '', author: '', file: null });
  const [isSummarizingBook, setIsSummarizingBook] = useState(false);
  const [isAcademicWorkModalOpen, setIsAcademicWorkModalOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallButton, setShowInstallButton] = useState(false);

  useEffect(() => {
    const isInstalled = window.matchMedia('(display-mode: standalone)').matches;
    if (isInstalled) {
      setShowInstallButton(false);
    }

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallButton(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    // Listen for changes in display mode
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (e: any) => {
      setShowInstallButton(!e.matches);
    };
    mediaQuery.addEventListener('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      mediaQuery.removeEventListener('change', handleDisplayModeChange);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredPrompt(null);
      setShowInstallButton(false);
    }
  };
  const [academicInput, setAcademicInput] = useState<{ 
    files: File[]; 
    instructions: string;
    styleFile: File | null;
    useStudentStyle: boolean;
    format: 'Ensaio' | 'Questões' | 'Comparativo' | 'Relatório';
  }>({ 
    files: [], 
    instructions: '',
    styleFile: null,
    useStudentStyle: false,
    format: 'Ensaio'
  });
  const [isGeneratingWork, setIsGeneratingWork] = useState(false);
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const [isMindMapModalOpen, setIsMindMapModalOpen] = useState(false);
  const [mindMapInput, setMindMapInput] = useState<{ title: string; instructions: string; file: File | null }>({ title: '', instructions: '', file: null });
  const [isGeneratingMindMap, setIsGeneratingMindMap] = useState(false);
  
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [examInput, setExamInput] = useState<{ files: File[] }>({ files: [] });
  const [examLevels, setExamLevels] = useState<any[]>([]);
  const [isGeneratingExam, setIsGeneratingExam] = useState(false);

  // Load data from localStorage
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setFichamentos(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to parse fichamentos:", e);
      }
    }
    setIsLoading(false);
  }, []);

  // Save data to localStorage
  useEffect(() => {
    if (!isLoading) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fichamentos));
    }
  }, [fichamentos, isLoading]);

  const selectedFichamento = useMemo(() => 
    fichamentos.find(f => f.id === selectedId) || null
  , [fichamentos, selectedId]);

  const filteredFichamentos = useMemo(() => {
    let result = fichamentos;
    
    if (activeTab === 'favorites') {
      result = result.filter(f => f.isFavorite);
    } else if (activeTab === 'recent') {
      result = [...result].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 5);
    }

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(f => 
        f.title.toLowerCase().includes(query) || 
        f.reference.author.toLowerCase().includes(query) ||
        f.summary.toLowerCase().includes(query)
      );
    }

    return result.sort((a, b) => b.updatedAt - a.updatedAt);
  }, [fichamentos, activeTab, searchQuery]);

  const handleCreateNew = () => {
    const newFichamento: Fichamento = {
      id: crypto.randomUUID(),
      title: 'Novo Fichamento',
      type: 'Resumo',
      reference: {
        author: '',
        title: '',
        edition: '',
        city: '',
        publisher: '',
        year: new Date().getFullYear().toString(),
      },
      theme: '',
      mainIdeas: [],
      contentSummary: '',
      citations: [],
      criticalComments: '',
      keywords: [],
      pagesFichadas: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      isFavorite: false,
    };
    setFichamentos([newFichamento, ...fichamentos]);
    setSelectedId(newFichamento.id);
    setIsEditing(true);
  };

  const handleAIUpload = async (file: File) => {
    setIsProcessingAI(true);
    try {
      let fileBase64 = '';
      let textContent = '';
      
      if (file.name.endsWith('.docx')) {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        textContent = result.value;
      } else if (file.name.endsWith('.txt')) {
        textContent = await file.text();
      } else {
        const reader = new FileReader();
        fileBase64 = await new Promise<string>((resolve) => {
          reader.onload = () => {
            const base64 = (reader.result as string).split(',')[1];
            resolve(base64);
          };
          reader.readAsDataURL(file);
        });
      }

      const result = await summarizeDocument(file, fileBase64, textContent);
      
      const newFichamento: Fichamento = {
        title: result.title || 'Novo Fichamento',
        type: (result.type as FichamentoType) || 'Resumo',
        reference: {
          author: result.reference?.author || '',
          title: result.reference?.title || '',
          edition: result.reference?.edition || '',
          city: result.reference?.city || '',
          publisher: result.reference?.publisher || '',
          year: result.reference?.year || new Date().getFullYear().toString(),
        },
        theme: result.theme || '',
        mainIdeas: result.mainIdeas || [],
        contentSummary: result.contentSummary || '',
        citations: (result.citations || []).map((c: any) => ({
          id: crypto.randomUUID(),
          text: c.text || '',
          page: c.page || '',
          authorYear: c.authorYear || '',
        })),
        criticalComments: result.criticalComments || '',
        keywords: result.keywords || [],
        pagesFichadas: result.pagesFichadas || '',
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isFavorite: false,
      };

      setFichamentos([newFichamento, ...fichamentos]);
      setSelectedId(newFichamento.id);
      setIsEditing(false);
      setIsSidebarOpen(false);
    } catch (error) {
      console.error('Erro no processamento IA:', error);
      alert('Ocorreu um erro ao processar o arquivo com IA. Verifique se a chave da API está configurada corretamente.');
    } finally {
      setIsProcessingAI(false);
    }
  };

  const handleSummarizeBook = async () => {
    if (!bookInput.title && !bookInput.file) return;
    setIsSummarizingBook(true);
    try {
      let fileBase64 = '';
      let textContent = '';
      if (bookInput.file) {
        if (bookInput.file.name.endsWith('.docx')) {
          const arrayBuffer = await bookInput.file.arrayBuffer();
          const result = await mammoth.extractRawText({ arrayBuffer });
          textContent = result.value;
        } else if (bookInput.file.name.endsWith('.txt')) {
          textContent = await bookInput.file.text();
        } else {
          const reader = new FileReader();
          fileBase64 = await new Promise((resolve) => {
            reader.onload = () => {
              const base64 = (reader.result as string).split(',')[1];
              resolve(base64);
            };
            reader.readAsDataURL(bookInput.file!);
          });
        }
      }

      const result = await summarizeBook(
        bookInput.title || bookInput.file?.name || 'Livro sem título', 
        bookInput.author,
        bookInput.file || undefined,
        fileBase64 || undefined,
        textContent || undefined
      );
      
      const newFichamento: Fichamento = {
        title: result.title || bookInput.title || bookInput.file?.name || 'Resumo de Livro',
        type: 'Resumo',
        reference: {
          author: result.reference?.author || bookInput.author || '',
          title: result.reference?.title || bookInput.title || bookInput.file?.name || '',
          edition: result.reference?.edition || '',
          city: result.reference?.city || '',
          publisher: result.reference?.publisher || '',
          year: result.reference?.year || new Date().getFullYear().toString(),
        },
        theme: result.theme || '',
        mainIdeas: result.mainIdeas || [],
        contentSummary: result.contentSummary || '',
        citations: (result.citations || []).map((c: any) => ({
          id: crypto.randomUUID(),
          text: c.text || '',
          page: c.page || '',
          authorYear: c.authorYear || '',
        })),
        criticalComments: result.criticalComments || '',
        keywords: result.keywords || [],
        pagesFichadas: result.pagesFichadas || 'Obra completa',
        classQuestions: result.classQuestions || [],
        reasoning: result.reasoning || '',
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isFavorite: false,
      };

      setFichamentos([newFichamento, ...fichamentos]);
      setSelectedId(newFichamento.id);
      setIsEditing(false);
      setIsBookSummaryModalOpen(false);
      setBookInput({ title: '', author: '', file: null });
    } catch (error) {
      console.error('Erro ao resumir livro:', error);
      alert('Ocorreu um erro ao gerar o resumo do livro. Verifique sua conexão e tente novamente.');
    } finally {
      setIsSummarizingBook(false);
    }
  };

  const handleGenerateAcademicWork = async () => {
    if (!academicInput.file) return;
    setIsGeneratingWork(true);
    try {
      let textContent = '';
      
      if (academicInput.files.length === 0) throw new Error('Nenhum arquivo selecionado.');

      for (const file of academicInput.files) {
        let fileText = '';
        if (file.name.endsWith('.docx')) {
          const arrayBuffer = await file.arrayBuffer();
          const result = await mammoth.extractRawText({ arrayBuffer });
          fileText = result.value;
        } else if (file.name.endsWith('.txt')) {
          fileText = await file.text();
        } else if (file.name.endsWith('.pdf')) {
          const arrayBuffer = await file.arrayBuffer();
          const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
          let text = '';
          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            text += content.items.map((item: any) => item.str).join(' ');
          }
          fileText = text;
        }
        
        if (fileText.trim().length === 0) {
          console.warn('Conteúdo extraído está vazio. Nome do arquivo:', file.name, 'Tipo:', file.type);
          throw new Error(`Não foi possível extrair texto do arquivo: ${file.name}`);
        }
        textContent += fileText + '\n\n';
      }

      let styleTextContent = '';
      if (academicInput.useStudentStyle && academicInput.styleFile) {
        if (academicInput.styleFile.name.endsWith('.docx')) {
          const arrayBuffer = await academicInput.styleFile.arrayBuffer();
          const result = await mammoth.extractRawText({ arrayBuffer });
          styleTextContent = result.value;
        } else if (academicInput.styleFile.name.endsWith('.txt')) {
          styleTextContent = await academicInput.styleFile.text();
        }
      }

      const result = await generateAcademicWork(
        academicInput.files, 
        academicInput.instructions,
        academicInput.useStudentStyle ? academicInput.styleFile || undefined : undefined,
        styleTextContent || undefined,
        textContent || undefined,
        academicInput.format
      );
      
      const newFichamento: Fichamento = {
        title: result.title || 'Trabalho Acadêmico',
        type: 'Trabalho Acadêmico',
        reference: {
          author: result.reference?.author || '',
          title: result.reference?.title || (academicInput.files.length > 0 ? academicInput.files[0].name : 'Trabalho'),
          edition: result.reference?.edition || '',
          city: result.reference?.city || '',
          publisher: result.reference?.publisher || '',
          year: result.reference?.year || new Date().getFullYear().toString(),
        },
        theme: result.theme || '',
        mainIdeas: result.mainIdeas || [],
        contentSummary: result.contentSummary || '',
        citations: [],
        criticalComments: '',
        keywords: result.keywords || [],
        pagesFichadas: 'Trabalho Completo',
        academicStructure: result.academicStructure,
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isFavorite: false,
      };

      setFichamentos([newFichamento, ...fichamentos]);
      setSelectedId(newFichamento.id);
      setIsEditing(false);
      setIsAcademicWorkModalOpen(false);
      setAcademicInput({ file: null, instructions: '', styleFile: null, useStudentStyle: false });
    } catch (error) {
      console.error('Erro ao gerar trabalho acadêmico:', error);
      alert('Ocorreu um erro ao gerar o trabalho acadêmico. Verifique sua conexão e tente novamente.');
    } finally {
      setIsGeneratingWork(false);
    }
  };

  const handleGenerateMindMap = async () => {
    if (!mindMapInput.title && !mindMapInput.file) return;
    setIsGeneratingMindMap(true);
    try {
      let fileBase64 = '';
      let textContent = '';
      if (mindMapInput.file) {
        if (mindMapInput.file.name.endsWith('.docx')) {
          const arrayBuffer = await mindMapInput.file.arrayBuffer();
          const result = await mammoth.extractRawText({ arrayBuffer });
          textContent = result.value;
        } else if (mindMapInput.file.name.endsWith('.txt')) {
          textContent = await mindMapInput.file.text();
        } else {
          const reader = new FileReader();
          fileBase64 = await new Promise((resolve) => {
            reader.onload = () => {
              const base64 = (reader.result as string).split(',')[1];
              resolve(base64);
            };
            reader.readAsDataURL(mindMapInput.file!);
          });
        }
      }

      const result = await generateMindMap(
        mindMapInput.title || mindMapInput.file?.name || 'Mapa Mental sem título',
        mindMapInput.instructions,
        mindMapInput.file || undefined,
        fileBase64 || undefined,
        textContent || undefined
      );
      
      const newFichamento: Fichamento = {
        title: result.title || mindMapInput.title || mindMapInput.file?.name || 'Mapa Mental',
        type: 'Mapa Mental',
        reference: {
          author: 'IA',
          title: result.title || mindMapInput.title || mindMapInput.file?.name || '',
          year: new Date().getFullYear().toString(),
        },
        theme: result.theme || '',
        mainIdeas: [],
        contentSummary: '',
        citations: [],
        criticalComments: '',
        keywords: result.keywords || [],
        pagesFichadas: 'Mapa Mental',
        mindMapData: result.mindMapData,
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isFavorite: false,
      };

      setFichamentos([newFichamento, ...fichamentos]);
      setSelectedId(newFichamento.id);
      setIsEditing(false);
      setIsMindMapModalOpen(false);
      setMindMapInput({ title: '', instructions: '', file: null });
    } catch (error) {
      console.error('Erro ao gerar mapa mental:', error);
      alert('Ocorreu um erro ao gerar o mapa mental. Verifique sua conexão e tente novamente.');
    } finally {
      setIsGeneratingMindMap(false);
    }
  };

  const handleGenerateExam = async () => {
    if (examInput.files.length === 0) return;
    setIsGeneratingExam(true);
    console.log('Iniciando geração de prova com', examInput.files.length, 'arquivos');
    try {
      // Process files
      const textContents: string[] = [];
      for (const file of examInput.files) {
        console.log('Processando arquivo:', file.name);
        if (file.name.endsWith('.docx')) {
          const arrayBuffer = await file.arrayBuffer();
          const result = await mammoth.extractRawText({ arrayBuffer });
          textContents.push(result.value);
        } else if (file.name.endsWith('.txt')) {
          textContents.push(await file.text());
        } else if (file.name.endsWith('.pdf')) {
          const arrayBuffer = await file.arrayBuffer();
          const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
          let text = '';
          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            // @ts-ignore
            text += content.items.map((item: any) => item.str).join(' ');
          }
          textContents.push(text);
        } else {
          console.warn('Tipo de arquivo não suportado para extração de texto:', file.name);
        }
      }

      console.log('Conteúdo extraído:', textContents.length, 'textos extraídos');

      // Generate 5 levels
      const levels: ExamLevel[] = await Promise.all(
        Array.from({ length: 5 }, (_, i) => i + 1).map(async (level) => {
          console.log('Gerando nível', level);
          const questions = await generateExamQuestions(examInput.files, level, textContents);
          return { level, questions };
        })
      );

      setExamLevels(levels);
      setIsExamModalOpen(false);
      setExamInput({ files: [] });
      alert('Prova gerada com sucesso!');
    } catch (error) {
      console.error('Erro ao gerar prova:', error);
      alert('Ocorreu um erro ao gerar a prova. Verifique sua conexão e tente novamente.');
    } finally {
      setIsGeneratingExam(false);
    }
  };

  const exportToPDF = async () => {
    const element = document.getElementById('pdf-export-content');
    if (!element || !selectedFichamento) return;

    setIsExportingPDF(true);
    try {
      // Ensure the element is prepared for capture but keep it off-screen
      element.style.left = '0';
      element.style.position = 'fixed';
      element.style.top = '0';
      element.style.zIndex = '-100'; // Keep it behind everything
      element.style.visibility = 'visible';
      element.style.display = 'block';
      
      // Wait for D3 to render
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      const canvas = await html2canvas(element, {
        scale: 2, // Scale 2 is usually enough and safer for large documents
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: 800,
        height: element.scrollHeight,
        windowWidth: 800,
        onclone: (clonedDoc) => {
          const clonedElement = clonedDoc.getElementById('pdf-export-content');
          if (clonedElement) {
            // Remove oklch colors that html2canvas can't parse by forcing them to standard formats
            const allElements = clonedElement.querySelectorAll('*');
            allElements.forEach(el => {
              const htmlEl = el as HTMLElement;
              const style = window.getComputedStyle(htmlEl);
              if (style.color && style.color.includes('oklch')) htmlEl.style.color = 'black';
              if (style.backgroundColor && style.backgroundColor.includes('oklch')) htmlEl.style.backgroundColor = 'transparent';
              if (style.borderColor && style.borderColor.includes('oklch')) htmlEl.style.borderColor = 'transparent';
            });
            clonedElement.style.left = '0';
            clonedElement.style.position = 'relative';
            clonedElement.style.display = 'block';
            clonedElement.style.visibility = 'visible';
          }
        }
      });
      
      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const imgWidth = canvas.width;
      const imgHeight = canvas.height;
      const ratio = pdfWidth / (imgWidth / 2); // Adjust for scale 2
      const canvasHeightInMm = (imgHeight / 2) * ratio;
      
      let heightLeft = canvasHeightInMm;
      let position = 0;
      
      pdf.addImage(dataUrl, 'JPEG', 0, position, pdfWidth, canvasHeightInMm);
      heightLeft -= pdfHeight;
      
      while (heightLeft > 0) {
        position = heightLeft - canvasHeightInMm;
        pdf.addPage();
        pdf.addImage(dataUrl, 'JPEG', 0, position, pdfWidth, canvasHeightInMm);
        heightLeft -= pdfHeight;
      }
      
      pdf.save(`fichamento-${selectedFichamento.title.toLowerCase().replace(/\s+/g, '-')}.pdf`);
    } catch (error) {
      console.error('Erro ao exportar PDF:', error);
      alert('Ocorreu um erro ao gerar o PDF. Tente novamente.');
    } finally {
      // ALWAYS reset styles
      element.style.left = '-9999px';
      element.style.zIndex = '-1';
      element.style.position = 'absolute';
      setIsExportingPDF(false);
    }
  };

  const exportToTXT = () => {
    if (!selectedFichamento) return;

    const f = selectedFichamento;
    let content = '';

    if (f.type === 'Trabalho Acadêmico' && f.academicStructure) {
      const s = f.academicStructure;
      content += `${f.title.toUpperCase()}\n`;
      content += `Autor: ${f.reference.author}\n`;
      content += `Data: ${new Date(f.createdAt).toLocaleDateString('pt-BR')}\n`;
      content += `Formato: ${s.format || 'Trabalho Acadêmico'}\n`;
      content += `\n${'='.repeat(50)}\n\n`;
      
      if (s.introduction) {
        content += `INTRODUÇÃO\n\n${s.introduction}\n\n`;
        content += `${'='.repeat(50)}\n\n`;
      }

      if (s.development) {
        content += `DESENVOLVIMENTO\n\n${s.development}\n\n`;
        content += `${'='.repeat(50)}\n\n`;
      }

      if (s.sections) {
        s.sections.forEach(sec => {
          content += `${sec.title.toUpperCase()}\n\n${sec.content}\n\n`;
          content += `${'='.repeat(50)}\n\n`;
        });
      }

      if (s.conclusion) {
        content += `CONCLUSÃO\n\n${s.conclusion}\n\n`;
        content += `${'='.repeat(50)}\n\n`;
      }

      content += `REFERÊNCIAS\n\n${s.references.join('\n')}\n\n`;
    } else if (f.type === 'Mapa Mental' && f.mindMapData) {
      content += `${f.title.toUpperCase()}\n`;
      content += `Tipo: Mapa Mental\n`;
      content += `\n${'='.repeat(50)}\n\n`;

      const traverse = (node: MindMapNode, depth: number = 0) => {
        content += `${'  '.repeat(depth)}- ${node.text}\n`;
        if (node.children) {
          node.children.forEach(child => traverse(child, depth + 1));
        }
      };
      traverse(f.mindMapData);
    } else {
      const reference = `${f.reference.author.toUpperCase()}. ${f.reference.title}. ${f.reference.edition ? f.reference.edition + '. ' : ''}${f.reference.city ? f.reference.city + ': ' : ''}${f.reference.publisher ? f.reference.publisher + ', ' : ''}${f.reference.year}.`;

      content += `${f.title.toUpperCase()}\n`;
      content += `Autor: ${f.reference.author}\n`;
      content += `Referência: ${reference}\n`;
      content += `\n${'='.repeat(50)}\n\n`;

      content += `1. RESUMO / CONTEÚDO\n\n`;
      if (f.theme) content += `Tema: "${f.theme}"\n\n`;
      content += `${f.contentSummary || 'Sem resumo.'}\n\n`;
      
      if (f.mainIdeas.length > 0) {
        content += `Principais Ideias:\n`;
        f.mainIdeas.forEach(idea => content += `- ${idea}\n`);
        content += `\n`;
      }

      content += `${'='.repeat(50)}\n\n`;
      content += `2. CITAÇÕES CHAVE\n\n`;
      if (f.citations.length === 0) {
        content += `Nenhuma citação registrada.\n`;
      } else {
        f.citations.forEach(c => {
          content += `"${c.text}"\n`;
          content += `(${c.authorYear || ''}${c.page ? ' • Pág. ' + c.page : ''})\n\n`;
        });
      }

      content += `${'='.repeat(50)}\n\n`;
      content += `3. ANÁLISE CRÍTICA\n\n`;
      content += `${f.criticalComments || 'Nenhum comentário crítico.'}\n\n`;
    }

    if (f.keywords.length > 0) {
      content += `${'='.repeat(50)}\n\n`;
      content += `PALAVRAS-CHAVE: ${f.keywords.join(', ')}\n`;
    }

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `fichamento-${f.title.toLowerCase().replace(/\s+/g, '-')}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleUpdate = (updated: Fichamento) => {
    setFichamentos(fichamentos.map(f => f.id === updated.id ? { ...updated, updatedAt: Date.now() } : f));
  };

  const handleDelete = (id: string) => {
    if (confirm('Tem certeza que deseja excluir este fichamento?')) {
      setFichamentos(fichamentos.filter(f => f.id !== id));
      if (selectedId === id) setSelectedId(null);
    }
  };

  const toggleFavorite = (id: string) => {
    setFichamentos(fichamentos.map(f => 
      f.id === id ? { ...f, isFavorite: !f.isFavorite, updatedAt: Date.now() } : f
    ));
  };

  return (
    <div className="flex h-[100dvh] bg-[var(--bg-color)] text-[var(--text-color)] font-sans overflow-hidden relative" style={{ fontFamily: 'var(--font-family)' }}>
      {/* Sidebar Overlay (Mobile) */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 left-0 w-72 bg-white border-r border-[#E5E5E5] flex flex-col shrink-0 z-50 transition-transform duration-300 lg:relative lg:translate-x-0 lg:w-64",
        isSidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="p-6 border-b border-[#E5E5E5] flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#4A4A4A]">
            <BookMarked className="w-6 h-6" />
            <h1 className="font-semibold text-lg tracking-tight">Fichamento</h1>
          </div>
          <button 
            onClick={() => setIsSidebarOpen(false)}
            className="p-2 hover:bg-[#F5F5F5] rounded-lg lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-6">
          <div className="space-y-3">
            <button 
              onClick={() => {
                handleCreateNew();
                setIsSidebarOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 bg-[#1A1A1A] text-white py-3 rounded-xl hover:bg-[#333] transition-colors font-medium shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Novo Fichamento
            </button>
            
            <button 
              onClick={() => {
                setActiveTab('exams');
                setIsSidebarOpen(false);
              }}
              className="w-full flex items-center justify-center gap-2 bg-white border border-[#E5E5E5] text-[#4A4A4A] py-3 rounded-xl hover:bg-[#F5F5F5] transition-colors font-medium"
            >
              <GraduationCap className="w-4 h-4 text-orange-500" />
              Sistema de Provas
            </button>
            
            <label className="w-full flex items-center justify-center gap-2 bg-white border-2 border-dashed border-[#E5E5E5] text-[#4A4A4A] py-3 rounded-xl hover:border-[#1A1A1A] hover:text-[#1A1A1A] transition-all font-medium cursor-pointer group">
              {isProcessingAI ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4 text-purple-500 group-hover:scale-110 transition-transform" />
              )}
              <span>{isProcessingAI ? 'Processando...' : 'Fichamento IA'}</span>
              <input 
                type="file" 
                className="hidden" 
                accept=".pdf,image/*,.docx,.txt" 
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleAIUpload(file);
                }}
                disabled={isProcessingAI}
              />
            </label>

            <button 
              onClick={() => setIsBookSummaryModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 bg-[#F5F5F5] text-[#4A4A4A] py-3 rounded-xl hover:bg-[#E5E5E5] transition-colors font-medium border border-[#E5E5E5]"
            >
              <BookOpen className="w-4 h-4 text-blue-500" />
              Resumir Livro
            </button>

            <button 
              onClick={() => setIsAcademicWorkModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 bg-[#F5F5F5] text-[#4A4A4A] py-3 rounded-xl hover:bg-[#E5E5E5] transition-colors font-medium border border-[#E5E5E5]"
            >
              <GraduationCap className="w-4 h-4 text-emerald-500" />
              Trabalho Acadêmico
            </button>

            <button 
              onClick={() => setIsMindMapModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 bg-[#F5F5F5] text-[#4A4A4A] py-3 rounded-xl hover:bg-[#E5E5E5] transition-colors font-medium border border-[#E5E5E5]"
            >
              <Network className="w-4 h-4 text-orange-500" />
              Mapa Mental
            </button>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-4 space-y-1">
          <NavItem 
            icon={<Mic className="w-4 h-4" />} 
            label="Transcrição" 
            active={activeTab === 'transcription'} 
            onClick={() => { setActiveTab('transcription'); setIsSidebarOpen(false); }} 
          />
          <NavItem 
            icon={<GraduationCap className="w-4 h-4" />} 
            label="Provas" 
            active={activeTab === 'exams'} 
            onClick={() => { setActiveTab('exams'); setIsSidebarOpen(false); }} 
          />
          <NavItem 
            icon={<Network className="w-4 h-4" />} 
            label="Análise de Vídeos" 
            active={activeTab === 'video-analysis'} 
            onClick={() => { setActiveTab('video-analysis'); setIsSidebarOpen(false); }} 
          />
          <NavItem 
            icon={<FileText className="w-4 h-4" />} 
            label="Todos" 
            active={activeTab === 'all'} 
            onClick={() => { setActiveTab('all'); setIsSidebarOpen(false); }} 
          />
          <NavItem 
            icon={<Star className="w-4 h-4" />} 
            label="Favoritos" 
            active={activeTab === 'favorites'} 
            onClick={() => { setActiveTab('favorites'); setIsSidebarOpen(false); }} 
          />
          <NavItem 
            icon={<Clock className="w-4 h-4" />} 
            label="Recentes" 
            active={activeTab === 'recent'} 
            onClick={() => { setActiveTab('recent'); setIsSidebarOpen(false); }} 
          />
          <NavItem 
            icon={<Settings className="w-4 h-4" />} 
            label="Configurações" 
            active={activeTab === 'settings'} 
            onClick={() => { setActiveTab('settings'); setIsSidebarOpen(false); }} 
          />

          {showInstallButton && (
            <button 
              onClick={handleInstallClick}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-emerald-600 bg-emerald-50 rounded-xl hover:bg-emerald-100 transition-colors mt-4"
            >
              <Download className="w-4 h-4" />
              Instalar Aplicativo
            </button>
          )}
          
          <div className="pt-6 pb-2 px-3 text-[10px] uppercase tracking-wider font-bold text-[#9E9E9E]">
            Categorias
          </div>
          <div className="px-3 py-2 text-sm text-[#9E9E9E] italic">
            Nenhuma categoria criada
          </div>
        </nav>

        <div className="p-4 border-t border-[#E5E5E5] text-[11px] text-[#9E9E9E] flex justify-between items-center">
          <span>{fichamentos.length} fichamentos</span>
          <span className="flex items-center gap-1">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
            Local
          </span>
        </div>
      </aside>

      {/* List View */}
      <main className={cn(
        "flex-1 flex flex-col min-w-0 bg-white transition-all duration-300",
        selectedId ? "hidden lg:flex" : "flex"
      )}>
        <header className="h-16 border-b border-[#E5E5E5] flex items-center gap-4 px-4 lg:px-6 shrink-0">
          <button 
            onClick={() => setIsSidebarOpen(true)}
            className="p-2 hover:bg-[#F5F5F5] rounded-lg lg:hidden text-[#4A4A4A]"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#9E9E9E]" />
            <input 
              type="text" 
              placeholder="Pesquisar..."
              className="w-full pl-10 pr-4 py-2 bg-[#F5F5F5] border-none rounded-lg text-sm focus:ring-1 focus:ring-[#1A1A1A] transition-all outline-none"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-1 lg:gap-3">
            <button className="p-2 hover:bg-[#F5F5F5] rounded-lg transition-colors text-[#4A4A4A] hidden sm:block">
              <Filter className="w-4 h-4" />
            </button>
            <button className="p-2 hover:bg-[#F5F5F5] rounded-lg transition-colors text-[#4A4A4A]">
              <Download className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto">
          {activeTab === 'exams' ? (
            <SimpleExamComponent bookContent={selectedFichamento?.contentSummary || ''} />
          ) : activeTab === 'video-analysis' ? (
            <VideoAnalysisComponent />
          ) : activeTab === 'transcription' ? (
            <AudioTranscriptionTab onSave={(f) => {
              setFichamentos([f, ...fichamentos]);
              setSelectedId(f.id);
              setIsEditing(false);
              setActiveTab('all');
            }} />
          ) : activeTab === 'settings' ? (
            <ThemeSettings />
          ) : filteredFichamentos.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-[#9E9E9E] p-8 text-center">
              <BookOpen className="w-12 h-12 mb-4 opacity-20" />
              <p className="text-lg font-medium">Nenhum fichamento</p>
              <p className="text-sm">Comece criando um novo fichamento.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#F5F5F5]">
              {filteredFichamentos.map((f) => (
                <FichamentoItem 
                  key={f.id} 
                  fichamento={f} 
                  active={selectedId === f.id}
                  onClick={() => {
                    setSelectedId(f.id);
                    setIsEditing(false);
                  }}
                  onToggleFavorite={() => toggleFavorite(f.id)}
                  customization={fichamentoCustomizations[f.id]}
                  onCustomize={() => setCustomizingId(f.id)}
                />
              ))}
            </div>
          )}
        </div>
      </main>

      {customizingId && (
        <FichamentoCustomizer
          fichamentoId={customizingId}
          initialColors={fichamentoCustomizations[customizingId] || { bgColor: '#ffffff', textColor: '#1a1a1a' }}
          onSave={saveCustomization}
          onClose={() => setCustomizingId(null)}
        />
      )}

      {/* Editor/Detail View */}
      <AnimatePresence mode="wait">
        {selectedFichamento && (
          <motion.div 
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed inset-0 lg:relative lg:inset-auto lg:w-[600px] xl:w-[700px] bg-white border-l border-[#E5E5E5] flex flex-col shrink-0 shadow-2xl z-50 lg:z-10"
          >
            <header className="h-16 border-b border-[#E5E5E5] flex items-center justify-between px-4 lg:px-6 shrink-0">
              <div className="flex items-center gap-2 lg:gap-4 min-w-0">
                <button 
                  onClick={() => setSelectedId(null)}
                  className="p-2 hover:bg-[#F5F5F5] rounded-lg transition-colors text-[#4A4A4A]"
                >
                  <ArrowLeft className="w-5 h-5 lg:w-4 lg:h-4" />
                </button>
                <h2 className="font-semibold text-sm truncate pr-4">
                  {isEditing ? 'Editando' : selectedFichamento.title}
                </h2>
              </div>
              <div className="flex items-center gap-1 lg:gap-2">
                {isEditing ? (
                  <button 
                    onClick={() => setIsEditing(false)}
                    className="flex items-center gap-2 bg-[#1A1A1A] text-white px-3 lg:px-4 py-1.5 rounded-lg text-xs lg:text-sm font-medium hover:bg-[#333] transition-colors"
                  >
                    <Save className="w-4 h-4" />
                    <span className="hidden sm:inline">Salvar</span>
                  </button>
                ) : (
                  <>
                    <button 
                      onClick={exportToTXT}
                      className="p-2 hover:bg-[#F5F5F5] rounded-lg transition-colors text-[#4A4A4A]"
                      title="Exportar TXT"
                    >
                      <FileText className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={exportToPDF}
                      disabled={isExportingPDF}
                      className="p-2 hover:bg-[#F5F5F5] rounded-lg transition-colors text-[#4A4A4A] disabled:opacity-50"
                      title="Exportar PDF"
                    >
                      {isExportingPDF ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
                    </button>
                    <button 
                      onClick={() => setIsEditing(true)}
                      className="p-2 hover:bg-[#F5F5F5] rounded-lg transition-colors text-[#4A4A4A]"
                      title="Editar"
                    >
                      <FileText className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={() => handleDelete(selectedFichamento.id)}
                      className="p-2 hover:bg-[#F5F5F5] rounded-lg transition-colors text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-4 lg:p-8">
              <div id="fichamento-content" className="bg-white">
                {isEditing ? (
                  <Editor 
                    fichamento={selectedFichamento} 
                    onUpdate={handleUpdate} 
                  />
                ) : (
                  <DetailView 
                    fichamento={selectedFichamento} 
                    onUpdate={handleUpdate}
                  />
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hidden PDF Export Template */}
      <style>
        {`
          #pdf-export-content, #pdf-export-content * {
            color-scheme: light !important;
            /* Force standard colors to avoid oklch parsing errors in html2canvas */
            --tw-text-opacity: 1 !important;
            --tw-bg-opacity: 1 !important;
            --tw-border-opacity: 1 !important;
            color: rgb(0, 0, 0) !important;
          }
          #pdf-export-content .text-emerald-900 { color: #064e3b !important; }
          #pdf-export-content .text-emerald-600 { color: #059669 !important; }
          #pdf-export-content .text-emerald-700 { color: #047857 !important; }
          #pdf-export-content .text-emerald-500 { color: #10b981 !important; }
          #pdf-export-content .text-emerald-400 { color: #34d399 !important; }
          #pdf-export-content .bg-emerald-50 { background-color: #ecfdf5 !important; }
          #pdf-export-content .bg-emerald-100 { background-color: #d1fae5 !important; }
          #pdf-export-content .bg-emerald-500 { background-color: #10b981 !important; }
          #pdf-export-content .bg-emerald-600 { background-color: #059669 !important; }
          #pdf-export-content .border-emerald-200 { border-color: #a7f3d0 !important; }
          #pdf-export-content .border-emerald-100 { border-color: #d1fae5 !important; }
          #pdf-export-content .text-purple-500 { color: #a855f7 !important; }
          #pdf-export-content .bg-purple-50 { background-color: #faf5ff !important; }
          #pdf-export-content .border-purple-100 { border-color: #f3e8ff !important; }
          #pdf-export-content .text-blue-500 { color: #3b82f6 !important; }
          #pdf-export-content .bg-blue-50 { background-color: #eff6ff !important; }
          #pdf-export-content .border-blue-200 { border-color: #bfdbfe !important; }
          #pdf-export-content .text-[#9E9E9E] { color: #9e9e9e !important; }
          #pdf-export-content .text-[#1A1A1A] { color: #1a1a1a !important; }
          #pdf-export-content .text-[#4A4A4A] { color: #4a4a4a !important; }
          #pdf-export-content .bg-[#F9F9F9] { background-color: #f9f9f9 !important; }
          #pdf-export-content .bg-[#F5F5F5] { background-color: #f5f5f5 !important; }
          #pdf-export-content .border-[#F0F0F0] { border-color: #f0f0f0 !important; }
          #pdf-export-content .border-[#E5E5E5] { border-color: #e5e5e5 !important; }
        `}
      </style>
      <div 
        id="pdf-export-content" 
        style={{ 
          position: 'absolute', 
          left: '-9999px', 
          top: 0, 
          width: '800px',
          backgroundColor: 'white',
          zIndex: -1
        }}
      >
        {selectedFichamento && <PDFTemplate fichamento={selectedFichamento} />}
      </div>

      {/* PDF Export Loading Overlay */}
      {isExportingPDF && (
        <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-md flex flex-col items-center justify-center text-white p-6 text-center">
          <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mb-6 animate-pulse">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
          </div>
          <h3 className="text-xl font-bold mb-2">Gerando seu PDF...</h3>
          <p className="text-white/60 text-sm max-w-xs">
            Isso pode levar alguns segundos dependendo do tamanho do seu trabalho acadêmico.
          </p>
        </div>
      )}

      {/* Academic Work Modal */}
      <AnimatePresence>
        {isAcademicWorkModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isGeneratingWork && setIsAcademicWorkModalOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl p-8 overflow-hidden"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-emerald-50 flex items-center justify-center">
                  <GraduationCap className="w-5 h-5 text-emerald-500" />
                </div>
                <div>
                  <h3 className="text-xl font-bold">Trabalho Acadêmico</h3>
                  <p className="text-sm text-[#9E9E9E]">Gere um trabalho completo a partir de um arquivo</p>
                </div>
              </div>

              <div className="space-y-4 mb-8">
                <div className="flex gap-2 p-1 bg-[#F5F5F5] rounded-xl mb-4">
                  <button
                    onClick={() => setAcademicInput({ ...academicInput, useStudentStyle: false })}
                    className={cn(
                      "flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2",
                      !academicInput.useStudentStyle ? "bg-white shadow-sm text-emerald-600" : "text-[#9E9E9E] hover:text-[#4A4A4A]"
                    )}
                  >
                    <GraduationCap className="w-3 h-3" />
                    ACADÊMICA
                  </button>
                  <button
                    onClick={() => setAcademicInput({ ...academicInput, useStudentStyle: true })}
                    className={cn(
                      "flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2",
                      academicInput.useStudentStyle ? "bg-white shadow-sm text-emerald-600" : "text-[#9E9E9E] hover:text-[#4A4A4A]"
                    )}
                  >
                    <User className="w-3 h-3" />
                    LINGUAGEM DO ALUNO
                  </button>
                </div>

                {academicInput.useStudentStyle && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-2 p-4 bg-emerald-50 rounded-xl border border-emerald-100"
                  >
                    <label className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider">Exemplo de Escrita do Aluno</label>
                    <div className="relative">
                      <input 
                        type="file" 
                        id="style-file-upload"
                        className="hidden"
                        accept=".pdf,image/*,.txt,.doc,.docx"
                        onChange={(e) => setAcademicInput({ ...academicInput, styleFile: e.target.files?.[0] || null })}
                        disabled={isGeneratingWork}
                      />
                      <label 
                        htmlFor="style-file-upload"
                        className={cn(
                          "w-full flex items-center gap-3 bg-white rounded-lg p-3 text-xs cursor-pointer hover:bg-emerald-100 transition-colors border border-emerald-200",
                          academicInput.styleFile ? "text-emerald-700 font-medium" : "text-[#9E9E9E]"
                        )}
                      >
                        <Upload className="w-4 h-4" />
                        {academicInput.styleFile ? academicInput.styleFile.name : "Upload de arquivo com sua escrita"}
                      </label>
                    </div>
                    <p className="text-[10px] text-emerald-600 italic">A IA usará este arquivo para mimetizar sua forma de escrever.</p>
                  </motion.div>
                )}

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Formato do Trabalho</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'Ensaio', label: 'Ensaio/Artigo' },
                      { id: 'Questões', label: 'Questões' },
                      { id: 'Comparativo', label: 'Comparativo' },
                      { id: 'Relatório', label: 'Relatório' }
                    ].map((fmt) => (
                      <button
                        key={fmt.id}
                        onClick={() => setAcademicInput({ ...academicInput, format: fmt.id as any })}
                        className={cn(
                          "py-2 px-3 rounded-lg text-[10px] font-bold transition-all border",
                          academicInput.format === fmt.id 
                            ? "bg-emerald-500 border-emerald-500 text-white shadow-sm" 
                            : "bg-white border-[#E5E5E5] text-[#9E9E9E] hover:border-emerald-200 hover:text-emerald-600"
                        )}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Documento Base</label>
                  <div className="relative">
                    <input 
                      type="file" 
                      id="academic-file-upload"
                      className="hidden"
                      accept=".pdf,image/*,.txt,.doc,.docx"
                      multiple
                      onChange={(e) => setAcademicInput({ ...academicInput, files: Array.from(e.target.files || []) })}
                      disabled={isGeneratingWork}
                    />
                    <label 
                      htmlFor="academic-file-upload"
                      className={cn(
                        "w-full flex flex-col items-center justify-center gap-3 bg-[#F5F5F5] rounded-xl p-8 text-sm cursor-pointer hover:bg-[#EEEEEE] transition-colors border-2 border-dashed",
                        academicInput.files.length > 0 ? "border-emerald-200 bg-emerald-50" : "border-[#E5E5E5]"
                      )}
                    >
                      {academicInput.files.length > 0 ? (
                        <div className="text-center">
                          <p className="text-sm font-semibold text-emerald-900">
                            {academicInput.files.length} arquivo(s) selecionado(s)
                          </p>
                          <ul className="text-xs text-emerald-700 mt-2">
                            {academicInput.files.map((f, i) => <li key={i}>{f.name}</li>)}
                          </ul>
                          <button 
                            onClick={(e) => {
                              e.preventDefault();
                              setAcademicInput({ ...academicInput, files: [] });
                            }}
                            className="text-xs text-emerald-600 hover:underline mt-2"
                          >
                            Remover todos
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="p-3 bg-white rounded-full shadow-sm">
                            <Upload className="w-6 h-6 text-[#9E9E9E]" />
                          </div>
                          <div className="text-center">
                            <p className="text-sm font-medium text-[#4A4A4A]">Clique para selecionar ou arraste</p>
                            <p className="text-[10px] text-[#9E9E9E] mt-1">PDF, Imagens, Word ou Texto</p>
                          </div>
                        </>
                      )}
                    </label>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Instruções Adicionais (Opcional)</label>
                  <textarea 
                    placeholder="Ex: Focar na análise sociológica, usar normas ABNT, etc."
                    value={academicInput.instructions ?? ''}
                    onChange={(e) => setAcademicInput({ ...academicInput, instructions: e.target.value })}
                    className="w-full p-4 bg-[#F5F5F5] border-none rounded-xl text-sm focus:ring-1 focus:ring-emerald-500 outline-none min-h-[100px] resize-none"
                    disabled={isGeneratingWork}
                  />
                </div>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => setIsAcademicWorkModalOpen(false)}
                  className="flex-1 py-3 rounded-xl font-medium text-[#4A4A4A] hover:bg-[#F5F5F5] transition-colors"
                  disabled={isGeneratingWork}
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleGenerateAcademicWork}
                  disabled={!academicInput.file || isGeneratingWork}
                  className="flex-1 py-3 rounded-xl font-medium bg-emerald-500 text-white hover:bg-emerald-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isGeneratingWork ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Gerando...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Gerar Trabalho</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Book Summary Modal */}
      <AnimatePresence>
        {isBookSummaryModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isSummarizingBook && setIsBookSummaryModalOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl p-8 overflow-hidden"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-blue-500" />
                </div>
                <div>
                  <h3 className="text-xl font-bold">Resumir Livro</h3>
                  <p className="text-sm text-[#9E9E9E]">Gere um resumo completo usando IA</p>
                </div>
              </div>

              <div className="space-y-4 mb-8">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Título do Livro</label>
                  <input 
                    type="text" 
                    className="w-full bg-[#F5F5F5] border-none rounded-xl p-3 text-sm focus:ring-1 focus:ring-blue-500 outline-none"
                    placeholder="Ex: O Capital"
                    value={bookInput.title ?? ''}
                    onChange={(e) => setBookInput({ ...bookInput, title: e.target.value })}
                    disabled={isSummarizingBook}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Autor (Opcional)</label>
                  <input 
                    type="text" 
                    className="w-full bg-[#F5F5F5] border-none rounded-xl p-3 text-sm focus:ring-1 focus:ring-blue-500 outline-none"
                    placeholder="Ex: Karl Marx"
                    value={bookInput.author ?? ''}
                    onChange={(e) => setBookInput({ ...bookInput, author: e.target.value })}
                    disabled={isSummarizingBook}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Arquivo do Livro (Opcional)</label>
                  <div className="relative">
                    <input 
                      type="file" 
                      id="book-file-upload"
                      className="hidden"
                      accept=".pdf,image/*,.docx,.txt"
                      onChange={(e) => setBookInput({ ...bookInput, file: e.target.files?.[0] || null })}
                      disabled={isSummarizingBook}
                    />
                    <label 
                      htmlFor="book-file-upload"
                      className={cn(
                        "w-full flex items-center gap-3 bg-[#F5F5F5] rounded-xl p-3 text-sm cursor-pointer hover:bg-[#EEEEEE] transition-colors border-2 border-dashed",
                        bookInput.file ? "border-blue-200 bg-blue-50" : "border-transparent"
                      )}
                    >
                      <Upload className={cn("w-4 h-4", bookInput.file ? "text-blue-500" : "text-[#9E9E9E]")} />
                      <span className={cn("truncate flex-1", bookInput.file ? "text-blue-700 font-medium" : "text-[#9E9E9E]")}>
                        {bookInput.file ? bookInput.file.name : "Upload do arquivo"}
                      </span>
                      {bookInput.file && (
                        <button 
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setBookInput({ ...bookInput, file: null });
                          }}
                          className="p-1 hover:bg-blue-100 rounded-full text-blue-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </label>
                  </div>
                  <p className="text-[10px] text-[#9E9E9E]">Formatos aceitos: PDF, Imagens, Word e Texto</p>
                </div>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => setIsBookSummaryModalOpen(false)}
                  className="flex-1 py-3 rounded-xl font-medium text-[#4A4A4A] hover:bg-[#F5F5F5] transition-colors"
                  disabled={isSummarizingBook}
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleSummarizeBook}
                  disabled={(!bookInput.title && !bookInput.file) || isSummarizingBook}
                  className="flex-1 py-3 rounded-xl font-medium bg-blue-500 text-white hover:bg-blue-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isSummarizingBook ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Resumindo...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Gerar Resumo</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Mind Map Modal */}
      <AnimatePresence>
        {isMindMapModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => !isGeneratingMindMap && setIsMindMapModalOpen(false)}
              className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl p-8 overflow-hidden"
            >
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center">
                  <Network className="w-5 h-5 text-orange-500" />
                </div>
                <div>
                  <h3 className="text-xl font-bold">Mapa Mental</h3>
                  <p className="text-sm text-[#9E9E9E]">Gere um mapa mental usando IA</p>
                </div>
              </div>

              <div className="space-y-4 mb-8">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Título do Mapa</label>
                  <input 
                    type="text" 
                    className="w-full bg-[#F5F5F5] border-none rounded-xl p-3 text-sm focus:ring-1 focus:ring-orange-500 outline-none"
                    placeholder="Ex: Estrutura do Projeto"
                    value={mindMapInput.title ?? ''}
                    onChange={(e) => setMindMapInput({ ...mindMapInput, title: e.target.value })}
                    disabled={isGeneratingMindMap}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Instruções (Opcional)</label>
                  <textarea 
                    className="w-full bg-[#F5F5F5] border-none rounded-xl p-3 text-sm focus:ring-1 focus:ring-orange-500 outline-none min-h-[100px]"
                    placeholder="Ex: Focar na estrutura de dados..."
                    value={mindMapInput.instructions ?? ''}
                    onChange={(e) => setMindMapInput({ ...mindMapInput, instructions: e.target.value })}
                    disabled={isGeneratingMindMap}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Arquivo de Referência (Opcional)</label>
                  <div className="relative">
                    <input 
                      type="file" 
                      id="mindmap-file-upload"
                      className="hidden"
                      accept=".pdf,image/*,.docx,.txt"
                      onChange={(e) => setMindMapInput({ ...mindMapInput, file: e.target.files?.[0] || null })}
                      disabled={isGeneratingMindMap}
                    />
                    <label 
                      htmlFor="mindmap-file-upload"
                      className={cn(
                        "w-full flex items-center gap-3 bg-[#F5F5F5] rounded-xl p-3 text-sm cursor-pointer hover:bg-[#EEEEEE] transition-colors border-2 border-dashed",
                        mindMapInput.file ? "border-orange-200 bg-orange-50" : "border-transparent"
                      )}
                    >
                      <Upload className={cn("w-4 h-4", mindMapInput.file ? "text-orange-500" : "text-[#9E9E9E]")} />
                      <span className={cn("truncate flex-1", mindMapInput.file ? "text-orange-700 font-medium" : "text-[#9E9E9E]")}>
                        {mindMapInput.file ? mindMapInput.file.name : "Upload do arquivo"}
                      </span>
                      {mindMapInput.file && (
                        <button 
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            setMindMapInput({ ...mindMapInput, file: null });
                          }}
                          className="p-1 hover:bg-orange-100 rounded-full text-orange-500"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </label>
                  </div>
                  <p className="text-[10px] text-[#9E9E9E]">Formatos aceitos: PDF, Imagens, Word e Texto</p>
                </div>
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => setIsMindMapModalOpen(false)}
                  className="flex-1 py-3 rounded-xl font-medium text-[#4A4A4A] hover:bg-[#F5F5F5] transition-colors"
                  disabled={isGeneratingMindMap}
                >
                  Cancelar
                </button>
                <button 
                  onClick={handleGenerateMindMap}
                  disabled={(!mindMapInput.title && !mindMapInput.file) || isGeneratingMindMap}
                  className="flex-1 py-3 rounded-xl font-medium bg-orange-500 text-white hover:bg-orange-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {isGeneratingMindMap ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Gerando...</span>
                    </>
                  ) : (
                    <>
                      <Network className="w-4 h-4" />
                      <span>Gerar Mapa</span>
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Exam Modal */}
      {/* Exam Modal removed */}
    </div>
  );
}

function NavItem({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all",
        active ? "bg-[#F5F5F5] text-[#1A1A1A]" : "text-[#9E9E9E] hover:bg-[#F9F9F9] hover:text-[#4A4A4A]"
      )}
    >
      {icon}
      {label}
    </button>
  );
}

interface FichamentoItemProps {
  key?: string;
  fichamento: Fichamento;
  active: boolean;
  onClick: () => void;
  onToggleFavorite: () => void;
  customization?: { bgColor: string; textColor: string };
  onCustomize: () => void;
}

function FichamentoItem({ fichamento, active, onClick, onToggleFavorite, customization, onCustomize }: FichamentoItemProps) {
  return (
    <div 
      onClick={onClick}
      style={{ backgroundColor: customization?.bgColor, color: customization?.textColor }}
      className={cn(
        "p-5 cursor-pointer transition-all border-l-4",
        active ? "border-[#1A1A1A]" : "border-transparent hover:opacity-90"
      )}
    >
      <div className="flex justify-between items-start mb-1">
        <h3 className="font-semibold text-sm truncate flex-1 pr-4">
          {fichamento.title}
        </h3>
        <div className="flex items-center gap-2">
          <button 
            className="p-1 hover:bg-black hover:bg-opacity-10 rounded relative z-50"
            onClick={(e) => {
              e.stopPropagation();
              onCustomize();
            }}
          >
            <Settings className="w-4 h-4" />
          </button>
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite();
            }}
            className={cn(
              "transition-colors",
              fichamento.isFavorite ? "text-yellow-500" : "hover:text-gray-500"
            )}
          >
            <Star className={cn("w-4 h-4", fichamento.isFavorite && "fill-current")} />
          </button>
        </div>
      </div>
      <p className="text-xs text-[#9E9E9E] mb-3 line-clamp-1">
        {fichamento.reference.author || 'Sem autor'} • {fichamento.reference.year} • {fichamento.type}
      </p>
      <p className="text-xs text-[#4A4A4A] line-clamp-2 leading-relaxed opacity-80">
        {fichamento.theme || fichamento.contentSummary || 'Nenhum conteúdo adicionado.'}
      </p>
      <div className="mt-4 flex items-center gap-3 text-[10px] text-[#9E9E9E] font-medium uppercase tracking-wider">
        <span className="flex items-center gap-1">
          <Quote className="w-3 h-3" />
          {fichamento.citations.length} citações
        </span>
        <span className="flex items-center gap-1">
          <Clock className="w-3 h-3" />
          {format(fichamento.updatedAt, "dd MMM", { locale: ptBR })}
        </span>
      </div>
    </div>
  );
}

function DetailView({ fichamento, onUpdate }: { fichamento: Fichamento, onUpdate: (f: Fichamento) => void }) {
  const [isDetecting, setIsDetecting] = useState(false);
  const [isHumanizing, setIsHumanizing] = useState(false);

  const handleAIDetection = async () => {
    if (fichamento.type !== 'Trabalho Acadêmico' || !fichamento.academicStructure) return;
    setIsDetecting(true);
    try {
      const s = fichamento.academicStructure;
      let fullText = `${s.introduction || ''}\n${s.development || ''}\n${s.conclusion || ''}`;
      if (s.sections) {
        s.sections.forEach(sec => {
          fullText += `\n${sec.title}\n${sec.content}`;
        });
      }
      const score = await detectAI(fullText);
      onUpdate({ ...fichamento, aiDetectionScore: score });
    } catch (error) {
      console.error('Erro na detecção de IA:', error);
      alert('Não foi possível realizar a detecção de IA no momento.');
    } finally {
      setIsDetecting(false);
    }
  };

  const handleHumanize = async () => {
    if (fichamento.type !== 'Trabalho Acadêmico' || !fichamento.academicStructure) return;
    setIsHumanizing(true);
    try {
      const s = fichamento.academicStructure;
      
      const promises: Promise<any>[] = [];
      if (s.introduction) promises.push(humanizeText(s.introduction).then(res => ({ type: 'intro', text: res })));
      if (s.development) promises.push(humanizeText(s.development).then(res => ({ type: 'dev', text: res })));
      if (s.conclusion) promises.push(humanizeText(s.conclusion).then(res => ({ type: 'concl', text: res })));
      
      if (s.sections) {
        s.sections.forEach((sec, i) => {
          promises.push(humanizeText(sec.content).then(res => ({ type: 'section', index: i, text: res })));
        });
      }

      const results = await Promise.all(promises);
      
      const newStructure = { ...s };
      results.forEach(res => {
        if (res.type === 'intro') newStructure.introduction = res.text;
        if (res.type === 'dev') newStructure.development = res.text;
        if (res.type === 'concl') newStructure.conclusion = res.text;
        if (res.type === 'section' && newStructure.sections) {
          newStructure.sections[res.index].content = res.text;
        }
      });

      onUpdate({
        ...fichamento,
        academicStructure: newStructure,
        isHumanized: true,
        aiDetectionScore: undefined // Reset score as it changed
      });
      alert('Texto humanizado com sucesso!');
    } catch (error) {
      console.error('Erro ao humanizar texto:', error);
      alert('Ocorreu um erro ao humanizar o texto.');
    } finally {
      setIsHumanizing(false);
    }
  };

  if (fichamento.type === 'Mapa Mental' && fichamento.mindMapData) {
    return (
      <div className="space-y-8 lg:space-y-10 max-w-4xl mx-auto pb-20">
        <section>
          <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">Mapa Mental Visual</h3>
          <h2 className="text-2xl lg:text-3xl font-serif font-bold text-[#1A1A1A] leading-tight mb-6">
            {fichamento.title}
          </h2>
          <MindMapRenderer data={fichamento.mindMapData} />
        </section>

        <section>
          <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">Palavras-Chave</h3>
          <div className="flex flex-wrap gap-2">
            {fichamento.keywords.map((word, i) => (
              <span key={i} className="bg-orange-50 text-orange-700 px-3 py-1 rounded-full text-xs font-medium border border-orange-100">
                #{word}
              </span>
            ))}
          </div>
        </section>
      </div>
    );
  }

  if (fichamento.type === 'Trabalho Acadêmico' && fichamento.academicStructure) {
    const s = fichamento.academicStructure;
    return (
      <div className="space-y-8 lg:space-y-10 max-w-2xl mx-auto pb-20">
        <div className="flex flex-wrap gap-3 p-4 bg-emerald-50 rounded-2xl border border-emerald-100 mb-6">
          <div className="flex-1 min-w-[200px]">
            <h4 className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider mb-2 flex items-center gap-2">
              <ShieldCheck className="w-3 h-3" />
              Análise de Originalidade
            </h4>
            <div className="flex items-center gap-4">
              {fichamento.aiDetectionScore !== undefined ? (
                <div className="flex items-center gap-2">
                  <div className="text-2xl font-bold text-emerald-900">{fichamento.aiDetectionScore}%</div>
                  <div className="text-[10px] text-emerald-600 leading-tight">
                    Probabilidade de<br />escrita por IA
                  </div>
                </div>
              ) : (
                <div className="text-sm text-emerald-600 italic">Análise não realizada</div>
              )}
              {fichamento.isHumanized && (
                <div className="px-2 py-1 bg-emerald-100 text-emerald-700 text-[10px] font-bold rounded uppercase tracking-wider flex items-center gap-1">
                  <Zap className="w-3 h-3" />
                  Humanizado
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handleAIDetection}
              disabled={isDetecting || isHumanizing}
              className="px-4 py-2 bg-white border border-emerald-200 rounded-xl text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {isDetecting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Percent className="w-3 h-3" />}
              {fichamento.aiDetectionScore !== undefined ? 'Reanalisar' : 'Detectar IA'}
            </button>
            <button
              onClick={handleHumanize}
              disabled={isDetecting || isHumanizing}
              className="px-4 py-2 bg-emerald-500 text-white rounded-xl text-xs font-bold hover:bg-emerald-600 transition-colors flex items-center gap-2 disabled:opacity-50 shadow-sm"
            >
              {isHumanizing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Zap className="w-3 h-3" />}
              Humanizar Texto
            </button>
          </div>
        </div>

        <section>
          <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">Título do Trabalho</h3>
          <h2 className="text-2xl lg:text-3xl font-serif font-bold text-[#1A1A1A] leading-tight">
            {fichamento.title}
          </h2>
        </section>

        {s.introduction && (
          <section>
            <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">Introdução</h3>
            <div className="prose prose-sm max-w-none text-[#4A4A4A] leading-relaxed whitespace-pre-wrap text-sm lg:text-base bg-white p-6 rounded-2xl border border-[#F0F0F0] shadow-sm">
              {s.introduction}
            </div>
          </section>
        )}

        {s.development && (
          <section>
            <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">Desenvolvimento</h3>
            <div className="prose prose-sm max-w-none text-[#4A4A4A] leading-relaxed whitespace-pre-wrap text-sm lg:text-base bg-white p-6 rounded-2xl border border-[#F0F0F0] shadow-sm">
              {s.development}
            </div>
          </section>
        )}

        {s.sections && s.sections.length > 0 && s.sections.map((section, i) => (
          <section key={i}>
            <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">{section.title}</h3>
            <div className="prose prose-sm max-w-none text-[#4A4A4A] leading-relaxed whitespace-pre-wrap text-sm lg:text-base bg-white p-6 rounded-2xl border border-[#F0F0F0] shadow-sm">
              {section.content}
            </div>
          </section>
        ))}

        {s.conclusion && (
          <section>
            <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">Conclusão</h3>
            <div className="prose prose-sm max-w-none text-[#4A4A4A] leading-relaxed whitespace-pre-wrap text-sm lg:text-base bg-white p-6 rounded-2xl border border-[#F0F0F0] shadow-sm">
              {s.conclusion}
            </div>
          </section>
        )}

        <section>
          <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">Referências Bibliográficas</h3>
          <div className="bg-[#F9F9F9] p-6 rounded-2xl border border-[#F0F0F0]">
            <ul className="space-y-3">
              {s.references.map((ref, i) => (
                <li key={i} className="text-sm font-serif text-[#1A1A1A] leading-relaxed">
                  {ref}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section>
          <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">Palavras-Chave</h3>
          <div className="flex flex-wrap gap-2">
            {fichamento.keywords.map((word, i) => (
              <span key={i} className="bg-[#F5F5F5] text-[#4A4A4A] px-3 py-1 rounded-full text-xs font-medium">
                #{word}
              </span>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-8 lg:space-y-10 max-w-2xl mx-auto pb-20">
      <section>
        <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">1. Referência Bibliográfica (ABNT)</h3>
        <div className="bg-[#F9F9F9] p-4 lg:p-6 rounded-2xl border border-[#F0F0F0]">
          <p className="text-base lg:text-lg font-serif italic text-[#1A1A1A] leading-relaxed">
            {fichamento.reference.author.toUpperCase()}. <span className="font-bold not-italic">{fichamento.reference.title}</span>. {fichamento.reference.edition && `${fichamento.reference.edition}. `}{fichamento.reference.city && `${fichamento.reference.city}: `}{fichamento.reference.publisher && `${fichamento.reference.publisher}, `}{fichamento.reference.year}.
          </p>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-6">
        <div>
          <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">2. Tipo de Fichamento</h3>
          <div className="flex items-center gap-2 text-sm font-medium text-[#1A1A1A]">
            <CheckCircle2 className="w-4 h-4 text-green-500" />
            {fichamento.type}
          </div>
        </div>
        <div>
          <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">9. Página(s) Fichadas</h3>
          <div className="text-sm font-medium text-[#1A1A1A]">
            {fichamento.pagesFichadas || 'Não especificado'}
          </div>
        </div>
      </section>

      <section>
        <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">3. Tema / Assunto</h3>
        <p className="text-sm lg:text-base text-[#1A1A1A] font-medium italic">
          {fichamento.theme || 'Não especificado'}
        </p>
      </section>

      <section>
        <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">4. Ideias Principais</h3>
        <ul className="list-disc list-inside space-y-2 text-sm lg:text-base text-[#4A4A4A]">
          {fichamento.mainIdeas.length > 0 ? fichamento.mainIdeas.map((idea, i) => (
            <li key={i}>{idea}</li>
          )) : <li className="italic text-[#9E9E9E]">Nenhuma ideia principal listada.</li>}
        </ul>
      </section>

      <section>
        <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">5. Resumo do Conteúdo</h3>
        <div className="prose prose-sm max-w-none text-[#4A4A4A] leading-relaxed whitespace-pre-wrap text-sm lg:text-base">
          {fichamento.contentSummary || 'Sem resumo.'}
        </div>
      </section>

      {fichamento.reasoning && (
        <section>
          <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">Raciocínios e Pensamentos</h3>
          <div className="prose prose-sm max-w-none text-[#4A4A4A] leading-relaxed whitespace-pre-wrap text-sm lg:text-base bg-blue-50 p-6 rounded-2xl border border-blue-100 italic">
            {fichamento.reasoning}
          </div>
        </section>
      )}

      {fichamento.classQuestions && fichamento.classQuestions.length > 0 && (
        <section>
          <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">Perguntas para o Professor</h3>
          <div className="bg-emerald-50 p-6 rounded-2xl border border-emerald-100">
            <ul className="list-disc list-inside space-y-3 text-sm lg:text-base text-emerald-900 font-medium">
              {fichamento.classQuestions.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section>
        <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-6">6. Citações Importantes</h3>
        <div className="space-y-6">
          {fichamento.citations.length === 0 ? (
            <p className="text-sm text-[#9E9E9E] italic">Nenhuma citação registrada.</p>
          ) : (
            fichamento.citations.map((citation) => (
              <div key={citation.id} className="relative pl-6 lg:pl-8 border-l-2 border-[#E5E5E5]">
                <Quote className="absolute -left-3 -top-2 w-5 h-5 lg:w-6 lg:h-6 text-[#F5F5F5] fill-current" />
                <p className="text-sm lg:text-base text-[#1A1A1A] leading-relaxed italic mb-2">
                  "{citation.text}"
                </p>
                <div className="flex items-center gap-2 text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">
                  {citation.authorYear && <span>({citation.authorYear})</span>}
                  {citation.page && <span>Pág. {citation.page}</span>}
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      <section>
        <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">7. Comentários Críticos</h3>
        <div className="bg-purple-50 p-6 rounded-2xl border border-purple-100 text-sm lg:text-base text-[#4A4A4A] leading-relaxed italic">
          {fichamento.criticalComments || 'Nenhum comentário crítico.'}
        </div>
      </section>

      <section>
        <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-[0.2em] mb-4">8. Palavras-Chave</h3>
        <div className="flex flex-wrap gap-2">
          {fichamento.keywords.length > 0 ? fichamento.keywords.map((word, i) => (
            <span key={i} className="bg-[#F5F5F5] text-[#4A4A4A] px-3 py-1 rounded-full text-xs font-medium">
              #{word}
            </span>
          )) : <span className="text-sm text-[#9E9E9E] italic">Nenhuma palavra-chave.</span>}
        </div>
      </section>
    </div>
  );
}

function Editor({ fichamento, onUpdate }: { fichamento: Fichamento, onUpdate: (f: Fichamento) => void }) {
  const handleChange = (field: string, value: any) => {
    onUpdate({ ...fichamento, [field]: value });
  };

  const handleRefChange = (field: string, value: string) => {
    onUpdate({
      ...fichamento,
      reference: { ...(fichamento.reference || {}), [field]: value } as Reference
    });
  };

  const addCitation = () => {
    const newCitation: Citation = { id: crypto.randomUUID(), text: '', page: '', authorYear: '' };
    onUpdate({ ...fichamento, citations: [...fichamento.citations, newCitation] });
  };

  const updateCitation = (id: string, field: string, value: string) => {
    onUpdate({
      ...fichamento,
      citations: fichamento.citations.map(c => c.id === id ? { ...c, [field]: value } : c)
    });
  };

  const removeCitation = (id: string) => {
    onUpdate({
      ...fichamento,
      citations: fichamento.citations.filter(c => c.id !== id)
    });
  };

  const handleListChange = (field: 'mainIdeas' | 'keywords' | 'classQuestions', index: number, value: string) => {
    const list = [...(fichamento[field] || [])];
    list[index] = value;
    onUpdate({ ...fichamento, [field]: list });
  };

  const addListItem = (field: 'mainIdeas' | 'keywords' | 'classQuestions') => {
    onUpdate({ ...fichamento, [field]: [...(fichamento[field] || []), ''] });
  };

  const removeListItem = (field: 'mainIdeas' | 'keywords' | 'classQuestions', index: number) => {
    onUpdate({ ...fichamento, [field]: (fichamento[field] || []).filter((_, i) => i !== index) });
  };

  if (fichamento.type === 'Trabalho Acadêmico' && fichamento.academicStructure) {
    const s = fichamento.academicStructure;
    const updateStructure = (field: string, value: any) => {
      onUpdate({
        ...fichamento,
        academicStructure: { ...s, [field]: value }
      });
    };

    const updateSection = (index: number, field: string, value: string) => {
      const newSections = [...(s.sections || [])];
      newSections[index] = { ...newSections[index], [field]: value };
      updateStructure('sections', newSections);
    };

    return (
      <div className="space-y-8 pb-32 max-w-2xl mx-auto">
        <div className="space-y-4">
          <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Título do Trabalho</label>
          <input 
            type="text" 
            className="w-full text-xl lg:text-2xl font-bold border-none p-0 focus:ring-0 placeholder:opacity-20"
            value={fichamento.title ?? ''}
            onChange={(e) => handleChange('title', e.target.value)}
          />
        </div>

        <div className="space-y-4">
          <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Formato</label>
          <select 
            className="w-full bg-[#F5F5F5] border-none rounded-lg p-2 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none"
            value={s.format ?? 'Ensaio'}
            onChange={(e) => updateStructure('format', e.target.value as any)}
          >
            <option value="Ensaio">Ensaio/Artigo</option>
            <option value="Questões">Questões</option>
            <option value="Comparativo">Comparativo</option>
            <option value="Relatório">Relatório</option>
          </select>
        </div>

        {s.introduction !== undefined && (
          <div className="space-y-4">
            <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Introdução</label>
            <textarea 
              className="w-full min-h-[150px] bg-white border border-[#E5E5E5] rounded-xl p-4 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none leading-relaxed"
              value={s.introduction ?? ''}
              onChange={(e) => updateStructure('introduction', e.target.value)}
            />
          </div>
        )}

        {s.development !== undefined && (
          <div className="space-y-4">
            <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Desenvolvimento</label>
            <textarea 
              className="w-full min-h-[300px] bg-white border border-[#E5E5E5] rounded-xl p-4 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none leading-relaxed"
              value={s.development ?? ''}
              onChange={(e) => updateStructure('development', e.target.value)}
            />
          </div>
        )}

        {s.sections && s.sections.map((section, i) => (
          <div key={i} className="space-y-4 p-4 bg-[#F9F9F9] rounded-2xl border border-[#F0F0F0]">
            <input 
              type="text"
              className="w-full font-bold bg-transparent border-none p-0 text-sm focus:ring-0"
              value={section.title ?? ''}
              onChange={(e) => updateSection(i, 'title', e.target.value)}
            />
            <textarea 
              className="w-full min-h-[150px] bg-white border border-[#E5E5E5] rounded-xl p-4 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none leading-relaxed"
              value={section.content ?? ''}
              onChange={(e) => updateSection(i, 'content', e.target.value)}
            />
          </div>
        ))}

        {s.conclusion !== undefined && (
          <div className="space-y-4">
            <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Conclusão</label>
            <textarea 
              className="w-full min-h-[150px] bg-white border border-[#E5E5E5] rounded-xl p-4 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none leading-relaxed"
              value={s.conclusion ?? ''}
              onChange={(e) => updateStructure('conclusion', e.target.value)}
            />
          </div>
        )}

        <div className="space-y-4">
          <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Referências</label>
          <textarea 
            className="w-full min-h-[100px] bg-[#F5F5F5] border-none rounded-xl p-4 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none"
            value={(s.references || []).join('\n')}
            onChange={(e) => updateStructure('references', e.target.value.split('\n'))}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 pb-32 max-w-2xl mx-auto">
      <div className="space-y-4">
        <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Título do Fichamento</label>
        <input 
          type="text" 
          className="w-full text-xl lg:text-2xl font-bold border-none p-0 focus:ring-0 placeholder:opacity-20"
          placeholder="Ex: Análise sobre o Capitalismo"
          value={fichamento.title ?? ''}
          onChange={(e) => handleChange('title', e.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">2. Tipo</label>
          <select 
            className="w-full bg-[#F5F5F5] border-none rounded-lg p-2 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none"
            value={fichamento.type ?? 'Citação'}
            onChange={(e) => handleChange('type', e.target.value as FichamentoType)}
          >
            <option value="Citação">Citação</option>
            <option value="Resumo">Resumo</option>
            <option value="Comentário">Comentário</option>
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">9. Páginas</label>
          <input 
            type="text" 
            className="w-full bg-[#F5F5F5] border-none rounded-lg p-2 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none"
            placeholder="Ex: p. 10-25"
            value={fichamento.pagesFichadas ?? ''}
            onChange={(e) => handleChange('pagesFichadas', e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-6 bg-[#F9F9F9] p-4 lg:p-6 rounded-2xl border border-[#F0F0F0]">
        <h3 className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">1. Referência Bibliográfica (ABNT)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-[10px] text-[#9E9E9E] font-medium">Autor(es)</label>
            <input 
              type="text" 
              className="w-full bg-white border border-[#E5E5E5] rounded-lg p-2 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none"
              placeholder="SOBRENOME, Nome"
              value={fichamento.reference?.author ?? ''}
              onChange={(e) => handleRefChange('author', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] text-[#9E9E9E] font-medium">Ano</label>
            <input 
              type="text" 
              className="w-full bg-white border border-[#E5E5E5] rounded-lg p-2 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none"
              placeholder="2024"
              value={fichamento.reference?.year ?? ''}
              onChange={(e) => handleRefChange('year', e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 space-y-2">
            <label className="text-[10px] text-[#9E9E9E] font-medium">Título da Obra</label>
            <input 
              type="text" 
              className="w-full bg-white border border-[#E5E5E5] rounded-lg p-2 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none"
              placeholder="Título completo do livro ou artigo"
              value={fichamento.reference?.title ?? ''}
              onChange={(e) => handleRefChange('title', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] text-[#9E9E9E] font-medium">Edição</label>
            <input 
              type="text" 
              className="w-full bg-white border border-[#E5E5E5] rounded-lg p-2 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none"
              placeholder="Ex: 2ª ed."
              value={fichamento.reference?.edition ?? ''}
              onChange={(e) => handleRefChange('edition', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <label className="text-[10px] text-[#9E9E9E] font-medium">Cidade</label>
            <input 
              type="text" 
              className="w-full bg-white border border-[#E5E5E5] rounded-lg p-2 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none"
              placeholder="Ex: São Paulo"
              value={fichamento.reference?.city ?? ''}
              onChange={(e) => handleRefChange('city', e.target.value)}
            />
          </div>
          <div className="sm:col-span-2 space-y-2">
            <label className="text-[10px] text-[#9E9E9E] font-medium">Editora</label>
            <input 
              type="text" 
              className="w-full bg-white border border-[#E5E5E5] rounded-lg p-2 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none"
              placeholder="Ex: Companhia das Letras"
              value={fichamento.reference?.publisher ?? ''}
              onChange={(e) => handleRefChange('publisher', e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">3. Tema / Assunto</label>
        <input 
          type="text" 
          className="w-full bg-[#F5F5F5] border-none rounded-lg p-3 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none italic"
          placeholder="Sobre o que o texto trata em uma frase..."
          value={fichamento.theme ?? ''}
          onChange={(e) => handleChange('theme', e.target.value)}
        />
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">4. Ideias Principais</label>
          <button onClick={() => addListItem('mainIdeas')} className="text-[10px] font-bold text-[#1A1A1A] flex items-center gap-1">
            <Plus className="w-3 h-3" /> Adicionar
          </button>
        </div>
        <div className="space-y-2">
          {fichamento.mainIdeas.map((idea, i) => (
            <div key={i} className="flex gap-2">
              <input 
                type="text" 
                className="flex-1 bg-[#F5F5F5] border-none rounded-lg p-2 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none"
                placeholder={`Ideia ${i + 1}`}
                value={idea ?? ''}
                onChange={(e) => handleListChange('mainIdeas', i, e.target.value)}
              />
              <button onClick={() => removeListItem('mainIdeas', i)} className="text-red-400 hover:text-red-600">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">5. Resumo do Conteúdo</label>
          <TranscriptionComponent onTranscribe={(text) => handleChange('contentSummary', (fichamento.contentSummary || '') + ' ' + text)} />
        </div>
        <textarea 
          className="w-full min-h-[150px] bg-white border border-[#E5E5E5] rounded-xl p-4 text-sm focus:ring-1 focus:ring-[#1A1A1A] outline-none leading-relaxed"
          placeholder="Explique o texto de forma objetiva com suas palavras..."
          value={fichamento.contentSummary ?? ''}
          onChange={(e) => handleChange('contentSummary', e.target.value)}
        />
      </div>

      <div className="space-y-4">
        <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Raciocínios e Pensamentos</label>
        <textarea 
          className="w-full min-h-[150px] bg-blue-50 border border-blue-100 rounded-xl p-4 text-sm focus:ring-1 focus:ring-blue-500 outline-none leading-relaxed italic"
          placeholder="Desenvolva seus raciocínios e pensamentos sobre a obra..."
          value={fichamento.reasoning ?? ''}
          onChange={(e) => handleChange('reasoning', e.target.value)}
        />
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">Perguntas para o Professor</label>
          <button onClick={() => addListItem('classQuestions')} className="text-[10px] font-bold text-[#1A1A1A] flex items-center gap-1">
            <Plus className="w-3 h-3" /> Adicionar
          </button>
        </div>
        <div className="space-y-2">
          {(fichamento.classQuestions || []).map((q, i) => (
            <div key={i} className="flex gap-2">
              <input 
                type="text" 
                className="flex-1 bg-emerald-50 border-emerald-100 rounded-lg p-2 text-sm focus:ring-1 focus:ring-emerald-500 outline-none text-emerald-900 font-medium"
                placeholder={`Pergunta ${i + 1}`}
                value={q ?? ''}
                onChange={(e) => handleListChange('classQuestions', i, e.target.value)}
              />
              <button onClick={() => removeListItem('classQuestions', i)} className="text-red-400 hover:text-red-600">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">6. Citações Importantes</label>
          <button onClick={addCitation} className="text-[10px] font-bold text-[#1A1A1A] flex items-center gap-1">
            <Plus className="w-3 h-3" /> Adicionar
          </button>
        </div>
        <div className="space-y-4">
          {fichamento.citations.map((citation) => (
            <div key={citation.id} className="bg-white border border-[#E5E5E5] rounded-xl p-4 space-y-3 group relative shadow-sm">
              <button onClick={() => removeCitation(citation.id)} className="absolute top-2 right-2 p-1 text-red-400 opacity-0 group-hover:opacity-100 transition-opacity">
                <Trash2 className="w-3 h-3" />
              </button>
              <textarea 
                className="w-full bg-transparent border-none p-0 text-sm focus:ring-0 italic placeholder:not-italic"
                placeholder="“Citação direta do autor”"
                value={citation.text ?? ''}
                onChange={(e) => updateCitation(citation.id, 'text', e.target.value)}
              />
              <div className="flex gap-4">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-[#9E9E9E] font-bold">Autor/Ano</span>
                  <input 
                    type="text" 
                    className="w-32 bg-[#F5F5F5] border-none rounded p-1 text-[10px] focus:ring-1 focus:ring-[#1A1A1A] outline-none"
                    placeholder="SOBRENOME, ano"
                    value={citation.authorYear ?? ''}
                    onChange={(e) => updateCitation(citation.id, 'authorYear', e.target.value)}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-[#9E9E9E] font-bold">Pág.</span>
                  <input 
                    type="text" 
                    className="w-16 bg-[#F5F5F5] border-none rounded p-1 text-[10px] focus:ring-1 focus:ring-[#1A1A1A] outline-none"
                    placeholder="X"
                    value={citation.page ?? ''}
                    onChange={(e) => updateCitation(citation.id, 'page', e.target.value)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">7. Comentários Críticos</label>
        <textarea 
          className="w-full min-h-[150px] bg-purple-50 border border-purple-100 rounded-xl p-4 text-sm focus:ring-1 focus:ring-purple-500 outline-none leading-relaxed italic"
          placeholder="Sua opinião, análise, relação com outros conteúdos..."
          value={fichamento.criticalComments ?? ''}
          onChange={(e) => handleChange('criticalComments', e.target.value)}
        />
      </div>

      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <label className="text-[10px] font-bold text-[#9E9E9E] uppercase tracking-wider">8. Palavras-Chave</label>
          <button onClick={() => addListItem('keywords')} className="text-[10px] font-bold text-[#1A1A1A] flex items-center gap-1">
            <Plus className="w-3 h-3" /> Adicionar
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {fichamento.keywords.map((word, i) => (
            <div key={i} className="flex items-center gap-1 bg-[#F5F5F5] px-2 py-1 rounded-lg">
              <input 
                type="text" 
                className="bg-transparent border-none p-0 text-xs focus:ring-0 outline-none w-20"
                placeholder="Palavra"
                value={word ?? ''}
                onChange={(e) => handleListChange('keywords', i, e.target.value)}
              />
              <button onClick={() => removeListItem('keywords', i)} className="text-red-400">
                <X className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

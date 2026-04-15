import { GoogleGenAI, Type } from "@google/genai";
import { Fichamento, FichamentoType, Question } from "../types";

let aiInstance: GoogleGenAI | null = null;

function getAI() {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY não configurada. Por favor, adicione a chave de API nas variáveis de ambiente.");
    }
    aiInstance = new GoogleGenAI({ apiKey });
  }
  return aiInstance;
}

function safeJsonParse(text: string) {
  try {
    return JSON.parse(text);
  } catch (e) {
    console.error("Failed to parse JSON:", e, "Text:", text);
    return null;
  }
}

export async function summarizeDocument(file: File, fileBase64: string, textContent?: string): Promise<Partial<Fichamento>> {
  const ai = getAI();
  const prompt = `
    Analise este documento acadêmico e gere um fichamento estruturado seguindo rigorosamente este formato JSON:
    {
      "title": "Título da Obra",
      "type": "Citação" | "Resumo" | "Comentário",
      "reference": {
        "author": "SOBRENOME, Nome",
        "title": "Título da obra",
        "edition": "Edição",
        "city": "Cidade",
        "publisher": "Editora",
        "year": "Ano"
      },
      "theme": "Tema central em uma frase",
      "mainIdeas": ["Ponto 1", "Ponto 2", "Ponto 3"],
      "contentSummary": "Resumo objetivo do conteúdo com suas próprias palavras",
      "citations": [
        { "text": "Citação direta", "page": "X", "authorYear": "(SOBRENOME, ano, p. X)" }
      ],
      "criticalComments": "Análise crítica e relação com outros conteúdos",
      "keywords": ["Palavra 1", "Palavra 2", "Palavra 3"],
      "pagesFichadas": "Ex: p. 10-25"
    }

    Extraia o máximo de informações possível do texto fornecido.
  `;

  const parts: any[] = [{ text: prompt }];
  
  if (textContent) {
    parts.push({ text: `Conteúdo do documento: ${textContent}` });
  } else {
    parts.push({
      inlineData: {
        mimeType: file.type,
        data: fileBase64,
      },
    });
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        parts: parts,
      },
    ],
    config: {
      responseMimeType: "application/json",
    },
  });

  return safeJsonParse(response.text) || {};
}

export async function summarizeBook(title: string, author?: string, file?: File, fileBase64?: string, textContent?: string): Promise<Partial<Fichamento>> {
  const ai = getAI();
  
  let basePrompt = `
    Gere um resumo acadêmico extremamente detalhado, profundo e abrangente do livro "${title}" ${author ? `de ${author}` : ''}.
    
    IMPORTANTE: O resumo deve ser muito extenso, equivalente a no mínimo 10 páginas de conteúdo denso, cobrindo todos os capítulos e nuances da obra.
    
    O resultado deve ser um JSON rigorosamente neste formato:
    {
      "title": "Título do Livro",
      "type": "Resumo",
      "reference": {
        "author": "SOBRENOME, Nome",
        "title": "Título completo do livro",
        "edition": "",
        "city": "",
        "publisher": "",
        "year": "Ano de publicação original"
      },
      "theme": "Tema central do livro em uma frase",
      "mainIdeas": ["Ideia principal 1", "Ideia principal 2", "Ideia principal 3", "Ideia principal 4", "Ideia principal 5", "Ideia principal 6", "Ideia principal 7", "Ideia principal 8"],
      "contentSummary": "Um resumo EXTREMAMENTE detalhado (mínimo 10 páginas de conteúdo), estruturado por capítulos ou partes, cobrindo a tese central, argumentação e evidências.",
      "citations": [
        { "text": "Citação 1", "page": "", "authorYear": "" },
        { "text": "Citação 2", "page": "", "authorYear": "" },
        { "text": "Citação 3", "page": "", "authorYear": "" },
        { "text": "Citação 4", "page": "", "authorYear": "" },
        { "text": "Citação 5", "page": "", "authorYear": "" }
      ],
      "classQuestions": [
        "Pergunta 1 para fazer ao professor em sala",
        "Pergunta 2 para fazer ao professor em sala",
        "Pergunta 3 para fazer ao professor em sala"
      ],
      "reasoning": "Desenvolvimento de raciocínios e pensamentos próprios sobre a obra, conectando ideias e expandindo a análise.",
      "criticalComments": "Uma análise crítica profunda sobre a importância da obra, seu contexto histórico e relevância acadêmica.",
      "keywords": ["Palavra-chave 1", "Palavra-chave 2", "Palavra-chave 3", "Palavra-chave 4", "Palavra-chave 5"],
      "pagesFichadas": "Obra completa"
    }
  `;

  let contents: any;

  if (textContent) {
    contents = {
      parts: [
        { text: `Analise este conteúdo do livro "${title}" ${author ? `de ${author}` : ''} e: ${basePrompt}` },
        { text: `Conteúdo do livro: ${textContent}` }
      ],
    };
  } else if (file && fileBase64) {
    contents = {
      parts: [
        { text: `Analise este arquivo do livro "${title}" ${author ? `de ${author}` : ''} e: ${basePrompt}` },
        {
          inlineData: {
            mimeType: file.type,
            data: fileBase64,
          },
        },
      ],
    };
  } else {
    contents = basePrompt;
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: contents,
    config: {
      responseMimeType: "application/json",
    },
  });

  return safeJsonParse(response.text) || {};
}

export async function generateAcademicWork(
  files: File[], 
  instructions: string,
  styleFile?: File,
  styleTextContent?: string,
  textContent?: string,
  format: 'Ensaio' | 'Questões' | 'Comparativo' | 'Relatório' = 'Ensaio'
): Promise<Partial<Fichamento>> {
  const ai = getAI();
  
  let styleInstruction = "O texto deve ser formal, acadêmico e bem estruturado.";
  const parts: any[] = [
    { text: "" }, // Placeholder for prompt
  ];

  if (textContent) {
    parts.push({ text: `Conteúdo dos documentos base: ${textContent}` });
  } else {
    for (const file of files) {
      const arrayBuffer = await file.arrayBuffer();
      const base64 = btoa(new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), ''));
      parts.push({
        inlineData: {
          mimeType: file.type,
          data: base64,
        },
      });
    }
  }

  if (styleTextContent || styleFile) {
    styleInstruction = `
      IMPORTANTE: Você deve mimetizar a "Linguagem do Aluno". 
      Analise o arquivo de estilo fornecido (que contém exemplos da escrita do aluno) e use-o como base para o estilo, tom, vocabulário e forma de construir frases do trabalho. 
      O trabalho deve parecer que foi escrito por essa mesma pessoa, mas mantendo a profundidade necessária para um trabalho acadêmico.
    `;
    
    if (styleTextContent) {
      parts.push({ text: `Exemplo de escrita do aluno: ${styleTextContent}` });
    } else if (styleFile) {
      const arrayBuffer = await styleFile.arrayBuffer();
      const base64 = btoa(new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), ''));
      parts.push({
        inlineData: {
          mimeType: styleFile.type,
          data: base64,
        },
      });
    }
  }

  const prompt = `
    Você é um assistente acadêmico sênior. Sua tarefa é analisar o documento fornecido e criar um TRABALHO ACADÊMICO no formato: ${format}.
    
    Siga estas instruções adicionais do usuário: "${instructions}"

    O resultado deve ser um JSON rigorosamente neste formato:
    {
      "title": "Título Sugerido para o Trabalho",
      "type": "Trabalho Acadêmico",
      "reference": {
        "author": "Autor Original do Documento",
        "title": "Título do Documento Original",
        "edition": "",
        "city": "",
        "publisher": "",
        "year": "Ano"
      },
      "theme": "Tema central do trabalho",
      "mainIdeas": ["Argumento 1", "Argumento 2", "Argumento 3"],
      "contentSummary": "Breve resumo do que foi produzido",
      "academicStructure": {
        "format": "${format}",
        "introduction": "Opcional: Introdução se o formato exigir",
        "development": "Opcional: Desenvolvimento se o formato for Ensaio",
        "conclusion": "Opcional: Conclusão",
        "sections": [
          { "title": "Título da Seção (ex: Pergunta 1, Comparação A, etc)", "content": "Conteúdo detalhado" }
        ],
        "references": ["Referência 1", "Referência 2"]
      },
      "keywords": ["Palavra 1", "Palavra 2", "Palavra 3"]
    }

    DIRETRIZES POR FORMATO:
    - Ensaio: Use introduction, development e conclusion.
    - Questões: Identifique as perguntas no documento e responda-as detalhadamente nas 'sections'.
    - Comparativo: Crie seções comparando diferentes elementos encontrados no texto.
    - Relatório: Estruture em seções técnicas (Objetivo, Metodologia, Resultados, etc).

    ${styleInstruction}
  `;

  parts[0].text = prompt;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        parts: parts,
      },
    ],
    config: {
      responseMimeType: "application/json",
    },
  });

  return safeJsonParse(response.text) || {};
}

export async function generateMindMap(
  title: string,
  instructions: string,
  file?: File,
  fileBase64?: string,
  textContent?: string
): Promise<Partial<Fichamento>> {
  const ai = getAI();
  
  const prompt = `
    Você é um especialista em visualização de dados e organização do conhecimento. 
    Sua tarefa é criar um MAPA MENTAL estruturado sobre o tema: "${title}".
    
    Instruções adicionais: "${instructions}"
    
    O resultado deve ser um JSON rigorosamente neste formato:
    {
      "title": "Título do Mapa Mental",
      "type": "Mapa Mental",
      "theme": "Tema central",
      "mindMapData": {
        "id": "root",
        "text": "Tema Central",
        "children": [
          {
            "id": "node1",
            "text": "Tópico Principal 1",
            "children": [
              { "id": "node1-1", "text": "Subtópico 1.1" },
              { "id": "node1-2", "text": "Subtópico 1.2" }
            ]
          },
          {
            "id": "node2",
            "text": "Tópico Principal 2",
            "children": [
              { "id": "node2-1", "text": "Subtópico 2.1" }
            ]
          }
        ]
      },
      "keywords": ["Palavra 1", "Palavra 2", "Palavra 3"]
    }

    Crie uma estrutura hierárquica rica, com pelo menos 4-6 tópicos principais e vários subtópicos para cada um, garantindo que o mapa seja abrangente e informativo.
  `;

  const parts: any[] = [{ text: prompt }];

  if (textContent) {
    parts.push({ text: `Conteúdo base: ${textContent}` });
  } else if (file && fileBase64) {
    parts.push({
      inlineData: {
        mimeType: file.type,
        data: fileBase64,
      },
    });
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: parts }],
    config: {
      responseMimeType: "application/json",
    },
  });

  return safeJsonParse(response.text) || {};
}

export async function detectAI(text: string): Promise<number> {
  const ai = getAI();
  const prompt = `
    Analise o seguinte texto e determine a probabilidade (em porcentagem de 0 a 100) de ele ter sido gerado por uma inteligência artificial.
    Considere padrões de linguagem, repetições, estrutura e tom.
    
    Texto: "${text}"
    
    Responda APENAS com um número inteiro entre 0 e 100.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: [{ text: prompt }] }],
  });

  const score = parseInt(response.text.trim());
  return isNaN(score) ? 50 : score;
}

export async function humanizeText(text: string, styleExample?: string): Promise<string> {
  const ai = getAI();
  let styleContext = "";
  if (styleExample) {
    styleContext = `Use este exemplo de escrita como base para o tom e estilo: "${styleExample}"`;
  }

  const prompt = `
    Sua tarefa é "humanizar" o texto acadêmico abaixo. 
    Isso significa torná-lo menos robótico, mais natural, variando a estrutura das frases, usando um vocabulário mais orgânico e evitando padrões típicos de IA, sem perder a qualidade acadêmica.
    
    Texto original: "${text}"
    
    ${styleContext}
    
    Retorne apenas o texto humanizado, mantendo a mesma estrutura (introdução, desenvolvimento ou conclusão se aplicável).
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: [{ text: prompt }] }],
  });

  return response.text.trim();
}

export async function generateExamQuestions(
  files: File[],
  level: number,
  textContent?: string[]
): Promise<Question[]> {
  const ai = getAI();
  
  // Combine content and split into smaller chunks (approx 10k characters each)
  const combinedText = textContent ? textContent.join('\n\n') : "";
  const chunkSize = 10000;
  const chunks = [];
  for (let i = 0; i < combinedText.length; i += chunkSize) {
    chunks.push(combinedText.substring(i, i + chunkSize));
  }

  // Generate a subset of questions per chunk to keep total tokens low
  const questionsPerChunk = Math.max(1, Math.floor(10 / chunks.length));
  const allQuestions: Question[] = [];

  for (const chunk of chunks) {
    const prompt = `
      Você é um professor acadêmico sênior. Com base no conteúdo fornecido, crie ${questionsPerChunk} questões para o Nível ${level} de um exame avançado.
      
      As questões devem ser uma mistura de múltipla escolha e escrita.
      
      O resultado deve ser um JSON rigorosamente neste formato:
      [
        {
          "id": "uuid",
          "type": "multiple-choice",
          "text": "Enunciado da questão",
          "options": ["Opção A", "Opção B", "Opção C", "Opção D"],
          "correctAnswer": "Opção correta"
        },
        {
          "id": "uuid",
          "type": "written",
          "text": "Enunciado da questão dissertativa"
        }
      ]
      
      Conteúdo: "${chunk}"
    `;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseMimeType: "application/json",
      },
    });

    try {
      const chunkQuestions = safeJsonParse(response.text);
      if (chunkQuestions) allQuestions.push(...chunkQuestions);
    } catch (e) {
      console.error("Erro ao parsear JSON de questões:", e);
    }
  }

  return allQuestions.slice(0, 10); // Return exactly 10 questions
}

export async function transcribeAudio(file: File, fileBase64: string): Promise<string> {
  const ai = getAI();
  
  const prompt = "Transcreva o áudio fornecido de forma precisa e fiel ao que foi dito.";

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: file.type,
              data: fileBase64,
            },
          },
        ],
      },
    ],
  });

  return response.text.trim();
}

export async function generateSimpleQuestion(bookContent: string, askedQuestions: string[] = []): Promise<Question> {
  const ai = getAI();
  
  const prompt = `
    Você é um professor acadêmico. Com base no conteúdo fornecido, crie UMA questão de múltipla escolha para testar o conhecimento do aluno.
    
    IMPORTANTE: NÃO repita nenhuma destas questões já feitas: ${askedQuestions.join('; ')}
    
    O resultado deve ser um JSON rigorosamente neste formato:
    {
      "id": "uuid",
      "type": "multiple-choice",
      "text": "Enunciado da questão",
      "options": ["Opção A", "Opção B", "Opção C", "Opção D"],
      "correctAnswer": "Opção correta"
    }
    
    Conteúdo: "${bookContent.substring(0, 5000)}"
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
    },
  });

  return safeJsonParse(response.text) || {};
}

export async function correctExamAnswer(
  question: Question,
  userAnswer: string
): Promise<{ isCorrect: boolean; explanation: string }> {
  const ai = getAI();
  
  const prompt = `
    Analise a resposta do usuário para a seguinte questão:
    Questão: "${question.text}"
    Resposta correta esperada: "${question.correctAnswer || 'N/A'}"
    Resposta do usuário: "${userAnswer}"
    
    Avalie se a resposta está correta.
    Retorne um JSON no formato:
    {
      "isCorrect": boolean,
      "explanation": "Explicação detalhada do porquê a resposta está correta ou incorreta, baseada no conteúdo dos livros."
    }
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      responseMimeType: "application/json",
    },
  });

  return safeJsonParse(response.text) || {};
}

export async function evaluateUserKnowledge(
  bookContent: string,
  chatHistory: { sender: 'ai' | 'user'; text: string }[],
  score: number,
  totalQuestions: number
): Promise<string> {
  const ai = getAI();
  
  const chatContext = chatHistory.map(m => `${m.sender}: ${m.text}`).join('\n');
  
  const prompt = `
    Você é um avaliador acadêmico. Com base no desempenho do aluno em uma prova e no histórico de dúvidas (chat), forneça uma avaliação detalhada do conhecimento do aluno sobre o conteúdo do livro.
    
    Conteúdo do livro (resumo): "${bookContent.substring(0, 2000)}"
    Pontuação: ${score} de ${totalQuestions}
    Histórico de dúvidas (chat):
    ${chatContext}
    
    Forneça uma avaliação em forma de texto, destacando pontos fortes, pontos fracos e sugestões de estudo.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: [{ text: prompt }] }],
  });

  return response.text.trim();
}

export async function chatWithAI(
  userMessage: string,
  questionText: string,
  bookContent: string
): Promise<string> {
  const ai = getAI();
  
  const prompt = `
    Você é um tutor acadêmico. O aluno está respondendo a uma questão baseada em um livro.
    Questão atual: "${questionText}"
    Conteúdo do livro: "${bookContent.substring(0, 2000)}"
    
    Pergunta do aluno: "${userMessage}"
    
    Responda de forma clara e educativa.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: [{ text: prompt }] }],
  });

  return response.text.trim();
}

export async function analyzeVideo(videoInput: string): Promise<string> {
  const ai = getAI();
  const prompt = `Analise o conteúdo do seguinte vídeo e forneça um resumo detalhado e pontos chave: "${videoInput}"`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: [{ text: prompt }] }],
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  return response.text.trim();
}

export async function processVideo(
  file?: File,
  fileBase64?: string,
  videoUrl?: string,
  action: 'analyze' | 'transcribe' | 'translate' = 'analyze',
  targetLanguage: string = 'Português'
): Promise<string> {
  const ai = getAI();
  
  let prompt = "";
  if (action === 'analyze') {
    prompt = "Analise o conteúdo deste vídeo e forneça um resumo detalhado e pontos chave.";
  } else if (action === 'transcribe') {
    prompt = `Transcreva o conteúdo deste vídeo fielmente na língua original.`;
  } else if (action === 'translate') {
    prompt = `Traduza o conteúdo deste vídeo para o idioma: ${targetLanguage}. Forneça a tradução completa.`;
  }

  const parts: any[] = [{ text: prompt }];

  if (file && fileBase64) {
    parts.push({
      inlineData: {
        mimeType: file.type,
        data: fileBase64,
      },
    });
  } else if (videoUrl) {
    parts.push({ text: `URL do vídeo: ${videoUrl}` });
  } else {
    throw new Error("Nenhum vídeo fornecido.");
  }

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: parts }],
    config: action === 'analyze' && videoUrl ? { tools: [{ googleSearch: {} }] } : undefined,
  });

  return response.text.trim();
}

export async function analyzeTranscription(transcription: string): Promise<string> {
  const ai = getAI();
  const prompt = `Analise a seguinte transcrição de áudio e forneça um resumo detalhado e pontos chave: "${transcription}"`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{ parts: [{ text: prompt }] }],
  });

  return response.text.trim();
}

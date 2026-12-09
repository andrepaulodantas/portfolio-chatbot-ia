export type Locale = "pt" | "en";

export type Copy = {
  mark: string;
  newChat: string;
  clear: string;
  history: string;
  emptyHistory: string;
  sources: string;
  emptyTitle: string;
  emptyBody: string;
  suggestions: string[];
  placeholder: string;
  send: string;
  stop: string;
  hint: string;
  mock: string;
  llm: string;
  fallback: string;
  offline: string;
  noSources: string;
  score: string;
  you: string;
  stopped: string;
  error: string;
  degree: string;
  areas: string;
  documents: string;
  blocks: string;
  openSources: string;
  closeSources: string;
};

export const copy: Record<Locale, Copy> = {
  pt: {
    mark: "documentos locais",
    newChat: "Nova conversa",
    clear: "Limpar histórico",
    history: "Histórico",
    emptyHistory: "Nenhuma conversa ainda.",
    sources: "Fontes",
    emptyTitle: "Pergunte aos documentos.",
    emptyBody:
      "As respostas saem dos arquivos em data/ e o painel ao lado mostra os trechos usados.",
    suggestions: [
      "Quem é André Paulo Dantas de Araújo?",
      "Como funciona o modo mock?",
      "Como a recuperação escolhe os trechos?",
    ],
    placeholder: "Escreva uma pergunta",
    send: "Enviar",
    stop: "Parar",
    hint: "Enter envia · Shift+Enter quebra a linha",
    mock: "modo mock",
    llm: "modelo",
    fallback: "reserva local",
    offline: "API indisponível",
    noSources: "Os trechos usados aparecem aqui.",
    score: "relevância",
    you: "Você",
    stopped: "Geração interrompida.",
    error: "Não foi possível falar com a API. Confira se o backend está no ar.",
    degree: "Ciência da Computação · UFF",
    areas: "Full stack · MLOps · Visão computacional",
    documents: "documentos",
    blocks: "blocos",
    openSources: "Fontes",
    closeSources: "Fechar fontes",
  },
  en: {
    mark: "local documents",
    newChat: "New chat",
    clear: "Clear history",
    history: "History",
    emptyHistory: "No conversations yet.",
    sources: "Sources",
    emptyTitle: "Ask the documents.",
    emptyBody:
      "Answers come from the files in data/, and the side panel shows the passages that were used.",
    suggestions: [
      "Who is André Paulo Dantas de Araújo?",
      "How does mock mode work?",
      "How does retrieval choose passages?",
    ],
    placeholder: "Write a question",
    send: "Send",
    stop: "Stop",
    hint: "Enter sends · Shift+Enter inserts a line",
    mock: "mock mode",
    llm: "model",
    fallback: "local fallback",
    offline: "API unavailable",
    noSources: "Passages used in the answer show up here.",
    score: "relevance",
    you: "You",
    stopped: "Generation stopped.",
    error: "Could not reach the API. Check that the backend is running.",
    degree: "Computer Science · UFF",
    areas: "Full stack · MLOps · Computer vision",
    documents: "documents",
    blocks: "blocks",
    openSources: "Show sources",
    closeSources: "Hide sources",
  },
};

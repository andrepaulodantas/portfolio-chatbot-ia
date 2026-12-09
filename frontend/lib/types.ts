export type Source = {
  id: string;
  title: string;
  source: string;
  score: number;
  excerpt: string;
};

export type Role = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: Role;
  content: string;
  sources?: Source[];
};

export type Conversation = {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
};

export type Health = {
  mode: string;
  model: string | null;
  retriever: string;
  documents: number;
  chunks: number;
};

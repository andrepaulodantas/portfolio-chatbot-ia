# Fonte

Portfolio chatbot with local document retrieval and an offline mode.  
Chatbot de portfólio com recuperação local de documentos e modo offline.

André Paulo Dantas de Araújo · PhD in Computer Science, Universidade Federal Fluminense (UFF)  
André Paulo Dantas de Araújo · Doutor em Ciência da Computação, Universidade Federal Fluminense (UFF)

![Fonte interface in mock mode, with the answer and the sources panel](docs/screenshot.png)

*Screenshot of the running app, with no provider key. The question was sent from the interface and the answer came from the local index.*  
*Captura da aplicação em execução, sem chave de provedor. A pergunta foi enviada pela interface e a resposta saiu do índice local.*

The name Fonte means source: each answer points at the passage it came from.  
O nome Fonte é literal: cada resposta aponta o trecho de onde saiu.

## English

### What it is

Fonte is a web chatbot. The screen is Next.js. The API is FastAPI. The corpus is the Markdown files in `data/`. A question retrieves the nearest blocks, and the answer cites those blocks.

The whole project runs with no network and no key. When `OPENAI_API_KEY` is empty, the API calls no model: it builds the answer from sentences in the retrieved block. When the key is set, the same route talks to a chat-completions endpoint and streams the text. If that call fails, the API returns to the local answer.

The interface stores the conversation in the browser, shows a panel with the title, path, score and excerpt of each block, and switches the chrome between Portuguese and English.

### Architecture

![Diagram: browser, Next.js, FastAPI, index and answer](docs/architecture.png)

```mermaid
flowchart LR
  UI["Next.js\nchat, history, sources"] -->|text/event-stream| API["FastAPI\n/chat and /health"]
  API --> RAG["TF-IDF\nor local fallback"]
  RAG --> DOCS["data/*.md"]
  API --> LLM["Provider\nor mock mode"]
```

The browser talks only to Next.js. `app/api/chat` and `app/api/health` proxy to FastAPI. The `/chat` stream has four events: `meta`, `sources`, `token` and `done`.

On startup each Markdown file is split on headings. The default retriever is TF-IDF, through scikit-learn: unigrams and bigrams, folded accents, Portuguese and English function words removed, ranked by cosine similarity. `RETRIEVER=local-hash` switches to a sparse embedding from `HashingVectorizer`, computed on the fly, with no weight file. `RETRIEVER=embeddings` tries to load `sentence-transformers` using the name in `EMBEDDING_MODEL`. If the library or the weights are not on the machine, the index falls back to TF-IDF and `/health` reports the backend that actually loaded.

### Stack

- Next.js 15, React 19, TypeScript, Tailwind CSS
- FastAPI, Uvicorn, Pydantic, HTTPX
- scikit-learn and NumPy for the index
- pytest for the API
- a unit test for the SSE parser and `tsc --noEmit` for the interface
- GitHub Actions, two jobs: API and interface

### Layout

```text
.
├── data/                     indexed Markdown notes
├── backend/
│   ├── app/                  FastAPI, index, generator and mock mode
│   ├── tests/                pytest
│   ├── pyproject.toml
│   └── requirements.txt
├── frontend/
│   ├── app/                  App Router and the /api/chat, /api/health proxy
│   ├── components/           transcript, history, composer, sources
│   └── lib/                  SSE parser, titles, interface copy
├── docs/                     screenshot and diagram
├── scripts/dev.sh            starts the API and the interface together
├── .env.example
└── .github/workflows/ci.yml
```

### Run it locally

The commands below were used on Linux with Python 3.12.3, Node.js 22.23.5 and npm 10.9.9. Git 2.43. The same steps work on macOS. On Windows, start the two processes in separate terminals, as in the manual run section.

#### Prerequisites

- Git 2.30 or newer
- Python 3.11 or newer, with the `venv` module. On Ubuntu 24.04 the package is `python3.12-venv`. This repository was tested with Python 3.12.3.
- Node.js 22 and npm 10. The interface typecheck and unit test use Node's test runner through `tsx`.

#### Clone

```bash
git clone https://github.com/andrepaulodantas/portfolio-chatbot-ia.git
cd portfolio-chatbot-ia
```

#### Environment

```bash
cp .env.example .env
```

The example already leaves `OPENAI_API_KEY` empty. Do not commit a secret. `.env` is listed in `.gitignore`.

Variables that matter:

| Variable | Role |
| --- | --- |
| `OPENAI_API_KEY` | Empty: mock mode. Set: call the provider. |
| `LLM_BASE_URL` | Chat-completions base URL. Default `https://api.openai.com/v1`. |
| `LLM_MODEL` | Model name on that provider. Default `gpt-4o-mini`. |
| `RETRIEVER` | `tfidf` (default), `local-hash` or `embeddings`. |
| `EMBEDDING_MODEL` | Only when `RETRIEVER=embeddings`. Not downloaded for you. |
| `API_URL` | Where Next.js forwards `/api/chat`. Default `http://127.0.0.1:8000`. |
| `MOCK_TOKEN_DELAY_MS` | Pause between chunks of the local answer, so the screen can show the stream. |
| `CORS_ORIGINS` | Origins allowed by the API. |

#### Install

Isolated Python environment at the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

Interface:

```bash
npm ci --prefix frontend
```

`scripts/dev.sh` creates the venv and installs both sides when they are missing. The commands above keep the step explicit.

#### Run

```bash
chmod +x scripts/dev.sh
./scripts/dev.sh
```

- Interface: http://127.0.0.1:3000
- API: http://127.0.0.1:8000
- Interactive API docs: http://127.0.0.1:8000/docs

The script stops both processes when either one exits. To run each in its own terminal:

```bash
source .venv/bin/activate
uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

```bash
cd frontend
API_URL=http://127.0.0.1:8000 npm run dev -- --hostname 127.0.0.1 --port 3000
```

A question the corpus can answer: "Como funciona o modo mock?". Another, in English: "How does mock mode work?". A question outside the corpus, such as the capital of a country, gets the line that says it is not in the documents. The API does not fill that gap with outside knowledge.

#### Tests

```bash
cd backend && ../.venv/bin/pytest -q
cd ../frontend && npm run typecheck && npm test
```

Pytest covers the health of the index, which file comes back for known questions, the SSE stream in mock mode, the shape of the provider request, and the fall back to the local answer when the call fails. The interface checks the event parser and the conversation-title trim, and `tsc` checks the TypeScript.

GitHub Actions repeats those two blocks on Python 3.12 and Node.js 22.

#### Mock mode

If `OPENAI_API_KEY` is missing or blank, `/health` reports `"mode": "mock"` and `"model": null`. `/chat` retrieves the blocks, sends the list on the `sources` event, then emits the answer in pieces on the `token` event. The local answer is extractive: it takes the sentence in the best block that overlaps the question the most, plus the following sentence, in document order, with a line saying the text came from the documents. There is no network call.

`MOCK_TOKEN_DELAY_MS` only controls the gap in that emission. Tests set it to zero.

To use a model, set the key and, if you want, `LLM_BASE_URL` and `LLM_MODEL`. The client asks for `stream: true` at `{LLM_BASE_URL}/chat/completions`. The key goes in the `Authorization` header and is not written into the response. If the connection or the status fails, the `done` event arrives with `"mode": "mock-fallback"` and the body becomes the local answer. The screen stays usable.

The dense index is optional on purpose. On a handful of Markdown files, TF-IDF answers a lexical question and needs no download. The fallback is there so the process still boots when a sentence model is not installed.

#### API

```bash
curl -s http://127.0.0.1:8000/health
```

```bash
curl -N -X POST http://127.0.0.1:8000/chat \
  -H 'content-type: application/json' \
  -d '{"messages":[{"role":"user","content":"How does mock mode work?"}]}'
```

The body accepts up to 40 messages, with `role` of `user`, `assistant` or `system`, and `top_k` from 1 to 8. Retrieval uses the latest user message. When a provider is configured, the last 12 user and assistant messages go with the request.

### License

MIT. Copyright (c) 2026 André Paulo Dantas de Araújo. The text is in `LICENSE`.

## Português

### O que é

Fonte é um chatbot web. A tela é Next.js. A API é FastAPI. O acervo são arquivos Markdown em `data/`. A pergunta recupera os blocos mais próximos e a resposta cita esses blocos.

Dá para rodar o projeto inteiro sem rede e sem chave. Com `OPENAI_API_KEY` vazio, a API não chama modelo nenhum: monta a resposta com frases do bloco recuperado. Com a chave definida, a mesma rota fala com um endpoint compatível com chat completions e devolve o texto em fluxo. Se essa chamada falha, a API volta para a resposta local.

A interface guarda o histórico da conversa no navegador, mostra um painel com título, caminho, score e recorte de cada bloco, e troca o idioma da tela entre português e inglês.

### Arquitetura

![Diagrama: navegador, Next.js, FastAPI, índice e resposta](docs/architecture.png)

```mermaid
flowchart LR
  UI["Next.js\nconversa, histórico, fontes"] -->|text/event-stream| API["FastAPI\n/chat e /health"]
  API --> RAG["TF-IDF\nou fallback local"]
  RAG --> DOCS["data/*.md"]
  API --> LLM["Provedor\nou modo mock"]
```

O navegador só fala com o Next.js. `app/api/chat` e `app/api/health` fazem proxy para o FastAPI. O fluxo de `/chat` tem quatro eventos: `meta`, `sources`, `token` e `done`.

Na subida, cada Markdown é partido nos títulos. O recuperador padrão é TF-IDF, com scikit-learn: unigramas e bigramas, acentos dobrados, palavras funcionais do português e do inglês fora do vetor, ordenação por cosseno. `RETRIEVER=local-hash` troca isso por um embedding esparso do `HashingVectorizer`, calculado na hora, sem arquivo de pesos. `RETRIEVER=embeddings` tenta carregar `sentence-transformers` com o nome em `EMBEDDING_MODEL`. Se a biblioteca ou os pesos não estiverem na máquina, o índice cai para TF-IDF e `/health` informa o backend que ficou carregado.

### Stack

- Next.js 15, React 19, TypeScript, Tailwind CSS
- FastAPI, Uvicorn, Pydantic, HTTPX
- scikit-learn e NumPy para o índice
- pytest para a API
- teste de unidade do parser de SSE e `tsc --noEmit` na interface
- GitHub Actions, dois trabalhos: API e interface

### Estrutura

```text
.
├── data/                     notas Markdown indexadas
├── backend/
│   ├── app/                  FastAPI, índice, gerador e modo mock
│   ├── tests/                pytest
│   ├── pyproject.toml
│   └── requirements.txt
├── frontend/
│   ├── app/                  App Router e proxy /api/chat, /api/health
│   ├── components/           conversa, histórico, compositor, fontes
│   └── lib/                  parser SSE, títulos, textos da interface
├── docs/                     captura e diagrama
├── scripts/dev.sh            sobe API e interface juntas
├── .env.example
└── .github/workflows/ci.yml
```

### Como executar

Os comandos abaixo foram usados em Linux com Python 3.12.3, Node.js 22.23.5 e npm 10.9.9. Git 2.43. Em macOS o mesmo roteiro vale. No Windows, os dois processos podem ser abertos em terminais separados, como na seção de execução manual.

#### Pré-requisitos

- Git 2.30 ou mais novo
- Python 3.11 ou mais novo, com o módulo `venv`. No Ubuntu 24.04 o pacote é `python3.12-venv`. Este repositório foi testado com Python 3.12.3.
- Node.js 22 e npm 10. A checagem de tipos e o teste da interface usam o runner nativo do Node via `tsx`.

#### Clonar

```bash
git clone https://github.com/andrepaulodantas/portfolio-chatbot-ia.git
cd portfolio-chatbot-ia
```

#### Ambiente

```bash
cp .env.example .env
```

O exemplo já deixa `OPENAI_API_KEY` vazio. Não coloque segredo no repositório. `.env` está no `.gitignore`.

Variáveis que importam:

| Variável | Papel |
| --- | --- |
| `OPENAI_API_KEY` | Vazia: modo mock. Preenchida: chama o provedor. |
| `LLM_BASE_URL` | Base compatível com chat completions. Padrão `https://api.openai.com/v1`. |
| `LLM_MODEL` | Nome do modelo nesse provedor. Padrão `gpt-4o-mini`. |
| `RETRIEVER` | `tfidf` (padrão), `local-hash` ou `embeddings`. |
| `EMBEDDING_MODEL` | Só se `RETRIEVER=embeddings`. Não vem baixado. |
| `API_URL` | Para onde o Next.js encaminha `/api/chat`. Padrão `http://127.0.0.1:8000`. |
| `MOCK_TOKEN_DELAY_MS` | Pausa entre pedaços da resposta local, para a tela mostrar o fluxo. |
| `CORS_ORIGINS` | Origens liberadas na API. |

#### Instalar

Ambiente Python isolado na raiz do repositório:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

Interface:

```bash
npm ci --prefix frontend
```

`scripts/dev.sh` cria o venv e instala as duas pontas se ainda não existirem. Os comandos acima deixam o passo explícito.

#### Rodar

```bash
chmod +x scripts/dev.sh
./scripts/dev.sh
```

- Interface: http://127.0.0.1:3000
- API: http://127.0.0.1:8000
- Documentação interativa da API: http://127.0.0.1:8000/docs

O script encerra os dois processos juntos quando um deles sai. Para subir cada um num terminal:

```bash
source .venv/bin/activate
uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

```bash
cd frontend
API_URL=http://127.0.0.1:8000 npm run dev -- --hostname 127.0.0.1 --port 3000
```

Uma pergunta que cai no acervo: "Como funciona o modo mock?". Outra, em inglês: "How does mock mode work?". Uma pergunta fora do acervo, como a capital de um país, recebe a frase de que isso não está nos documentos. A API não completa o buraco com conhecimento de fora.

#### Testes

```bash
cd backend && ../.venv/bin/pytest -q
cd ../frontend && npm run typecheck && npm test
```

O pytest cobre saúde do índice, qual arquivo volta para perguntas conhecidas, o fluxo SSE em modo mock, a forma do pedido ao provedor e a queda para a resposta local quando a chamada falha. A interface verifica o parser de eventos e o corte do título da conversa, e o `tsc` confere o TypeScript.

O GitHub Actions repete esses dois blocos em Python 3.12 e Node.js 22.

#### Modo mock

Se `OPENAI_API_KEY` está ausente ou em branco, `/health` responde `"mode": "mock"` e `"model": null`. O `/chat` recupera os blocos, manda a lista no evento `sources` e em seguida emite a resposta em pedaços no evento `token`. A resposta local é extrativa: pega a frase do melhor bloco que mais cruza com a pergunta e a frase seguinte, na ordem do documento, com uma linha dizendo que o texto veio dos documentos. Não há chamada de rede.

`MOCK_TOKEN_DELAY_MS` só controla o intervalo dessa emissão. Nos testes o valor é zero.

Para usar um modelo, preencha a chave e, se quiser, `LLM_BASE_URL` e `LLM_MODEL`. O cliente pede `stream: true` em `{LLM_BASE_URL}/chat/completions`. A chave fica no header `Authorization` e não é escrita na resposta. Se a conexão ou o status falham, o evento `done` vem com `"mode": "mock-fallback"` e o corpo passa a ser a resposta local. A tela continua utilizável.

O índice denso é opcional de propósito. Para poucos Markdowns, TF-IDF acerta a pergunta lexical e não exige download. O fallback existe para o processo subir mesmo quando o modelo de sentenças não está instalado.

#### API

```bash
curl -s http://127.0.0.1:8000/health
```

```bash
curl -N -X POST http://127.0.0.1:8000/chat \
  -H 'content-type: application/json' \
  -d '{"messages":[{"role":"user","content":"Como funciona o modo mock?"}]}'
```

O corpo aceita até 40 mensagens, com `role` em `user`, `assistant` ou `system`, e `top_k` de 1 a 8. A recuperação usa a última mensagem de usuário. Quando há provedor, as últimas 12 mensagens de usuário e assistente seguem junto com o pedido.

### Licença

MIT. Copyright (c) 2026 André Paulo Dantas de Araújo. O texto está em `LICENSE`.

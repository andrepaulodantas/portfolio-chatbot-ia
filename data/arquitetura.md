# Arquitetura

O navegador fala só com o Next.js. A tela é App Router, em TypeScript, com Tailwind. O histórico de mensagens fica em localStorage, no navegador, sob a chave fonte.v1. O painel de fontes mostra título, caminho, score e um recorte do bloco recuperado.

As rotas de API do Next fazem proxy para o FastAPI. API_URL aponta para o backend. O padrão é o endereço local na porta 8000. O proxy repassa o corpo do POST de chat como text/event-stream, sem esperar a página inteira.

O contrato do fluxo tem quatro eventos. meta traz o modo e o recuperador. sources traz a lista de trechos. token traz um pedaço de texto. done encerra e confirma o modo, inclusive quando houve mock-fallback.

O FastAPI expõe a rota de saúde e a rota de chat. CORS libera a origem do frontend. O script dev sobe o uvicorn na porta 8000 e o next dev na porta 3000, no mesmo terminal, e encerra os dois juntos.

# Architecture

The browser talks only to Next.js. The screen is the App Router, in TypeScript, with Tailwind. Message history lives in localStorage, in the browser, under the key fonte.v1. The sources panel shows the title, the path, the score, and a snippet of the retrieved block.

The Next API routes proxy to FastAPI. API_URL points at the backend. The default is the local address on port 8000. The proxy forwards the chat POST body as text/event-stream, without waiting for the whole page.

The stream contract has four events. meta carries the mode and the retriever. sources carries the passage list. token carries a piece of text. done closes the stream and confirms the mode, including when mock-fallback ran.

FastAPI exposes the health route and the chat route. CORS allows the frontend origin. The dev script starts uvicorn on port 8000 and next dev on port 3000, in one terminal, and stops both together.

# MLOps neste repositório

O ambiente Python é um venv isolado na raiz do repositório, criado com python3 -m venv .venv. As dependências da API estão pinadas em backend/requirements.txt. A configuração sensível entra por variável de ambiente, a partir do arquivo .env, que o Git ignora. O arquivo de exemplo documenta os nomes e não traz segredo.

O health check é o ponto de operação. Ele informa se o processo está no ar, se o modo é mock ou llm, qual recuperador carregou e quantos documentos e blocos existem. Isso evita adivinhar se o fallback de embedding aconteceu.

O fluxo de integração no GitHub Actions tem dois trabalhos. Um cria o venv, instala backend/requirements.txt e roda pytest. O outro instala o frontend, roda o typecheck do TypeScript e um teste de unidade do parser de eventos SSE. Falha de provedor não quebra o serviço: a API volta para a resposta local.

Nada disso treina modelo. O exercício de MLOps aqui é reproducibilidade, configuração explícita, teste automático e degradação controlada.

# MLOps in this repository

The Python environment is an isolated venv at the repository root, created with python3 -m venv .venv. API dependencies are pinned in backend/requirements.txt. Sensitive configuration comes in through environment variables, from the .env file, which Git ignores. The example file documents the names and carries no secret.

The health check is the operational signal. It tells whether the process is up, whether the mode is mock or llm, which retriever loaded, and how many documents and blocks exist. That removes the guesswork about whether the embedding fallback ran.

GitHub Actions runs two jobs. One creates the venv, installs backend/requirements.txt, and runs pytest. The other installs the frontend, runs the TypeScript typecheck, and a unit test for the SSE event parser. A provider failure does not take the service down: the API returns to the local answer.

Nothing here trains a model. The MLOps exercise is reproducibility, explicit configuration, automated tests, and controlled degradation.

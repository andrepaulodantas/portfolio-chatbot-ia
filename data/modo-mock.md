# Modo mock

O modo mock existe para o Fonte funcionar sem rede e sem chave de provedor. Se a variável OPENAI_API_KEY estiver ausente ou vazia, a API não chama nenhum modelo externo. O endpoint de saúde responde com mode igual a mock.

A resposta local é extrativa. O índice devolve os trechos mais próximos da pergunta e o gerador escolhe frases desses trechos, na ordem em que aparecem no documento. Uma frase de abertura indica que o texto veio dos documentos. Se nenhum termo da pergunta aparece nos trechos, a API diz que o acervo não cobre a pergunta e lista os títulos indexados. Ela não completa a lacuna com conhecimento de fora.

MOCK_TOKEN_DELAY_MS controla a pausa entre pedaços da resposta, só para a interface mostrar o fluxo. Nos testes o valor fica em zero.

Para usar um modelo, defina OPENAI_API_KEY, e se quiser LLM_BASE_URL e LLM_MODEL. O padrão de LLM_BASE_URL é a API compatível com chat completions, e o de LLM_MODEL é o nome do modelo nesse provedor. O cliente pede a resposta em stream. A chave fica só no ambiente, nunca no repositório. O arquivo de exemplo deixa OPENAI_API_KEY em branco de propósito.

Se a chamada ao provedor falha, o Fonte muda para mock-fallback: entrega a resposta local e o evento done marca esse modo. A interface continua utilizável.

# Mock mode

Mock mode lets Fonte run with no network and no provider key. When OPENAI_API_KEY is missing or empty, the API does not call an external model. The health endpoint reports mode mock.

The local answer is extractive. The index returns the passages closest to the question, and the generator picks sentences from those passages in document order. A short opening line says the text comes from the documents. If no term from the question shows up in the passages, the API says the corpus does not cover the question and lists the indexed titles. It does not fill the gap with outside knowledge.

MOCK_TOKEN_DELAY_MS sets the pause between chunks of the answer so the interface can show the stream. Tests set it to zero.

To use a model, set OPENAI_API_KEY, and optionally LLM_BASE_URL and LLM_MODEL. LLM_BASE_URL defaults to an endpoint that speaks chat completions, and LLM_MODEL is the model name on that provider. The client asks for a streamed reply. The key lives only in the environment, never in the repository. The example env file ships with OPENAI_API_KEY blank on purpose.

If the provider call fails, Fonte switches to mock-fallback: it returns the local answer and the done event records that mode. The interface stays usable.

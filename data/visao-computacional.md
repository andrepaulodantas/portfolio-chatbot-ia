# Visão computacional e este chatbot

Um pipeline de visão computacional costuma seguir quatro passos: ingerir a imagem, extrair características, indexar e atender a consulta. O Fonte repete essa forma com texto. A ingestão lê Markdown. A característica é o vetor TF-IDF, ou o embedding esparso quando o recuperador local-hash está ativo. A consulta é a pergunta. A resposta servida cita a evidência, em vez de devolver só um rótulo.

André Paulo Dantas de Araújo trabalha com visão computacional e com IA generativa. Este projeto não é um detector de objetos e não apresenta um dataset de imagens. Ele usa a mesma disciplina de pipeline: entrada explícita, representação que dá para inspecionar, e uma saída que mostra de onde veio.

Quando um embedding de sentenças está disponível na máquina, o recuperador pode trocar o TF-IDF por vetores densos. Sem o modelo, o fallback local mantém o pipeline de pé. É o mesmo critério de um serviço de visão que precisa responder mesmo quando o peso grande não foi montado no ambiente.

# Computer vision and this chatbot

A computer vision pipeline usually has four steps: ingest the image, extract features, index them, and serve the query. Fonte repeats that shape with text. Ingestion reads Markdown. The feature is the TF-IDF vector, or the sparse embedding when the local-hash retriever is active. The query is the question. The served answer cites the evidence instead of returning only a label.

André Paulo Dantas de Araújo works in computer vision and generative AI. This project is not an object detector and it does not ship an image dataset. It uses the same pipeline discipline: an explicit input, a representation that can be inspected, and an output that shows where it came from.

When a sentence embedding model is available on the machine, the retriever can replace TF-IDF with dense vectors. Without the model, the local fallback keeps the pipeline up. That is the same rule as a vision service that still has to answer when the large weight file is not mounted.

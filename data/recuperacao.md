# Recuperação TF-IDF

A recuperação escolhe os trechos comparando a pergunta com cada bloco de Markdown. O critério é a similaridade de cosseno: entram os blocos em que os termos da pergunta pesam mais.

O acervo é a pasta data, com um arquivo Markdown por assunto. Na subida da API, cada arquivo é partido nos títulos Markdown. Um bloco curto demais é descartado. Cada bloco guarda título, caminho e texto.

O recuperador padrão é TF-IDF, via scikit-learn e TfidfVectorizer. O analisador dobra acentos, descarta palavras funcionais do português e do inglês, e gera unigramas e bigramas. A pergunta passa pelo mesmo analisador. A ordenação usa similaridade de cosseno. O pedido pode definir top_k entre 1 e 8. O padrão é 3.

RETRIEVER escolhe o backend. tfidf é o padrão e o mais estável neste acervo pequeno, porque a pergunta e os documentos compartilham vocabulário. local-hash usa HashingVectorizer, um embedding esparso calculado na hora, sem arquivo de pesos e sem rede. embeddings tenta carregar sentence-transformers com o nome em EMBEDDING_MODEL. Se a biblioteca ou os pesos não estiverem na máquina, o índice cai para TF-IDF e o health indica o backend que ficou de fato carregado. Esse é o fallback local: a API sobe mesmo sem modelo denso.

A escolha é deliberada. Para poucos arquivos Markdown, TF-IDF acerta perguntas lexicais e não exige download. O embedding denso fica opcional.

# TF-IDF retrieval

The corpus is the data directory, one Markdown file per subject. When the API starts, each file is split on Markdown headings. A block that is too short is dropped. Each block keeps a title, a path, and the text.

The default retriever is TF-IDF, through scikit-learn and TfidfVectorizer. The analyzer folds accents, drops Portuguese and English function words, and builds unigrams and bigrams. The question goes through the same analyzer. Ranking uses cosine similarity. A request may set top_k from 1 to 8. The default is 3.

RETRIEVER selects the backend. tfidf is the default and the most stable choice for this small corpus, because the question and the documents share vocabulary. local-hash uses HashingVectorizer, a sparse embedding computed on the fly, with no weight file and no network. embeddings tries to load sentence-transformers using the name in EMBEDDING_MODEL. If the library or the weights are not on the machine, the index falls back to TF-IDF and health reports the backend that actually loaded. That is the local fallback: the API still boots without a dense model.

The choice is deliberate. On a handful of Markdown files, TF-IDF answers lexical questions and needs no download. A dense embedding stays optional.

"""Cross-encoder reranking for RAG candidates."""
from functools import lru_cache


MODEL_NAME = "BAAI/bge-reranker-large"


@lru_cache(maxsize=1)
def _model():
    from sentence_transformers import CrossEncoder

    from core.rag.model_paths import reranker_path
    local_model = reranker_path()
    if not (local_model / "model.safetensors").is_file():
        # Never download an unpinned model at request time; callers degrade to vector order.
        raise FileNotFoundError(f"本地重排模型未安装: {local_model}")
    return CrossEncoder(str(local_model), max_length=512, local_files_only=True)


def rerank(query: str, documents: list, limit: int = 3, *, strict: bool = False) -> list:
    """Score query-document pairs; retain vector order when scores tie."""
    if not documents:
        return []
    try:
        scores = _model().predict([(query, doc.page_content) for doc in documents])
        return [doc for _, doc in sorted(
            enumerate(documents), key=lambda item: float(scores[item[0]]), reverse=True
        )[:limit]]
    except Exception as error:
        if strict:
            raise
        print(f"[RAG] Reranker unavailable ({error}); using vector order")
        return documents[:limit]

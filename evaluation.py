test_dataset = [
    {
        "question": "What is artificial intelligence?",
        "relevant_ids": ["chunk_0"],
        "relevant_text": "Artificial intelligence",
    },
    {
        "question": "How does machine learning work?",
        "relevant_ids": ["chunk_1"],
        "relevant_text": "Machine learning",
    },
    {
        "question": "What is retrieval-augmented generation?",
        "relevant_ids": ["chunk_2"],
        "relevant_text": "retrieval-augmented generation",
    },
]


def hit_rate_at_k(retrieved_ids, relevant_ids, k=5):
    return int(any(doc_id in relevant_ids for doc_id in retrieved_ids[:k]))


def evaluate_retrieval(dataset, k=5):
    from cross_encoder import rerank_documents

    hits = 0
    for index, item in enumerate(dataset, start=1):
        question = item["question"]
        documents = rerank_documents(question, top_k=k, fetch_k=max(k * 2, 10))
        relevant_ids = item.get("relevant_ids") or []
        retrieved_ids = [document["id"] for document in documents]
        if relevant_ids:
            hit = hit_rate_at_k(retrieved_ids, relevant_ids, k)
        else:
            target = (item.get("relevant_text") or "").casefold()
            hit = int(
                bool(target)
                and any(
                    target in document["text"].casefold()
                    for document in documents[:k]
                )
            )
        hits += hit
        print(
            f"Question {index}: {question}\n"
            f"  Retrieved: {retrieved_ids}\n"
            f"  Hit Rate@{k}: {hit}"
        )

    score = hits / len(dataset) if dataset else 0.0
    print(f"\nAggregate Hit Rate@{k}: {score:.3f} ({hits}/{len(dataset)})")
    return score


if __name__ == "__main__":
    evaluate_retrieval(test_dataset)

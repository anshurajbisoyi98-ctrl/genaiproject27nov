import os

from dotenv import load_dotenv
from google import genai

from cross_encoder import rerank_documents

load_dotenv()

API_KEY = os.getenv("GEMINI_API_KEY")
client = genai.Client(api_key=API_KEY)
GEMINI_MODEL = "gemini-3.8-flash"
MIN_RERANK_SCORE = 0.0


def ask_question(question):
    documents = rerank_documents(question, top_k=5, fetch_k=10)
    return generate_answer(question, documents)


def generate_answer(question, documents):
    if not documents or documents[0]["rerank_score"] < MIN_RERANK_SCORE:
        return "I don't know. The answer is not in the document."

    context = "\n\n".join(
        f"[Page {document['page']}] {document['text']}" for document in documents
    )
    prompt = f"""You are a careful study tutor. Answer the user's question using only the document context below.
If the context does not contain enough evidence, say: "I don't know. The answer is not in the document."
Do not use outside knowledge. Keep the answer concise and cite supporting pages using [Page N].

DOCUMENT CONTEXT:
{context}

QUESTION:
{question}
"""
    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=prompt,
    )
    return (response.text or "").strip()


if __name__ == "__main__":
    print("PDF RAG Chatbot. Type 'exit' to quit.")
    while True:
        question = input("\nAsk a question: ").strip()
        if question.lower() in {"exit", "quit"}:
            break
        if not question:
            continue
        try:
            print(f"\n{ask_question(question)}")
        except Exception as error:
            print(f"\nUnable to answer right now: {error}")

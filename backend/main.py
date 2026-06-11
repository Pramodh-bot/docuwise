from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import httpx
import pytesseract
from PIL import Image
import fitz  # PyMuPDF
import io
import base64
import os
import tempfile

app = FastAPI(title="DocuWise API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

OLLAMA_URL = os.getenv("OLLAMA_URL", "http://localhost:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3")

# ─── Helpers ────────────────────────────────────────────────────────────────

def extract_text_from_pdf(file_bytes: bytes) -> str:
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    text = ""
    for page in doc:
        text += page.get_text()
    return text.strip()

def extract_text_from_image(file_bytes: bytes) -> str:
    image = Image.open(io.BytesIO(file_bytes))
    text = pytesseract.image_to_string(image)
    return text.strip()

async def call_ollama(prompt: str) -> str:
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
    }
    async with httpx.AsyncClient(timeout=120.0) as client:
        try:
            resp = await client.post(f"{OLLAMA_URL}/api/generate", json=payload)
            resp.raise_for_status()
            return resp.json().get("response", "").strip()
        except httpx.ConnectError:
            raise HTTPException(
                status_code=503,
                detail=f"Cannot connect to Ollama at {OLLAMA_URL}. Make sure Ollama is running (`ollama serve`)."
            )
        except Exception as e:
            raise HTTPException(status_code=500, detail=str(e))

# ─── Routes ─────────────────────────────────────────────────────────────────

class QuestionRequest(BaseModel):
    text: str
    question: str

class SummaryRequest(BaseModel):
    text: str

@app.get("/health")
async def health():
    """Check Ollama connectivity."""
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            r = await client.get(f"{OLLAMA_URL}/api/tags")
            models = [m["name"] for m in r.json().get("models", [])]
        return {"status": "ok", "ollama": "connected", "models": models}
    except Exception as e:
        return {"status": "degraded", "ollama": "disconnected", "error": str(e)}

@app.post("/extract")
async def extract_text(file: UploadFile = File(...)):
    """Upload a PDF or image, get back extracted text."""
    content = await file.read()
    fname = file.filename.lower()

    if fname.endswith(".pdf"):
        text = extract_text_from_pdf(content)
    elif fname.endswith((".png", ".jpg", ".jpeg", ".bmp", ".tiff", ".webp")):
        text = extract_text_from_image(content)
    else:
        raise HTTPException(status_code=400, detail="Unsupported file type. Upload PDF or image.")

    if not text:
        raise HTTPException(status_code=422, detail="No text could be extracted from the file.")

    return {"text": text, "char_count": len(text), "filename": file.filename}

@app.post("/summarize")
async def summarize(req: SummaryRequest):
    """Summarize extracted text using Ollama."""
    prompt = f"""You are a document analysis assistant.

Summarize the following document clearly and concisely. Structure your summary with:
1. A 2-3 sentence overview
2. Key points (bullet list)
3. Important details or numbers mentioned

Document:
\"\"\"
{req.text[:6000]}
\"\"\"

Summary:"""
    summary = await call_ollama(prompt)
    return {"summary": summary}

@app.post("/ask")
async def ask_question(req: QuestionRequest):
    """Answer a question about the document using Ollama RAG-style prompt."""
    prompt = f"""You are a precise document Q&A assistant. Use only the provided document to answer the question.
If the answer is not in the document, say "I couldn't find this in the document."

Document:
\"\"\"
{req.text[:6000]}
\"\"\"

Question: {req.question}

Answer:"""
    answer = await call_ollama(prompt)
    return {"answer": answer}

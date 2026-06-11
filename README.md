# DocuWise — Multimodal Document Intelligence

Upload PDFs or images → extract text with OCR → summarize or ask questions, all powered by a **local Ollama LLM**. No data leaves your machine.

---

## Architecture

```
Browser (React/Vite)
      │  HTTP
      ▼
FastAPI Backend  ──► Tesseract OCR  (images → text)
                 ──► PyMuPDF         (PDF → text)
                 ──► Ollama API      (LLM inference)
```

---

## Prerequisites

| Tool | Install |
|------|---------|
| Python 3.10+ | https://python.org |
| Node.js 18+ | https://nodejs.org |
| Tesseract OCR | See below |
| Ollama | https://ollama.ai |

### Install Tesseract

**Ubuntu/Debian:**
```bash
sudo apt-get install tesseract-ocr
```

**macOS:**
```bash
brew install tesseract
```

**Windows:** Download from https://github.com/UB-Mannheim/tesseract/wiki

---

## Setup & Run

### 1. Pull an Ollama model (one-time)
```bash
ollama pull llama3
# or: ollama pull mistral
```

### 2. Start Ollama
```bash
ollama serve
```

### 3. Start the backend
```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 4. Start the frontend
```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173** in your browser.

---

## Configuration

Set environment variables to change defaults:

```bash
# Use a different model
export OLLAMA_MODEL=mistral

# Use a remote Ollama instance
export OLLAMA_URL=http://192.168.1.100:11434
```

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/health` | Check Ollama connectivity |
| POST | `/extract` | Upload file → get text |
| POST | `/summarize` | Summarize extracted text |
| POST | `/ask` | Q&A over document |

---

## Supported File Types

- **PDF** — text extraction via PyMuPDF
- **Images** — PNG, JPG, JPEG, BMP, TIFF, WebP via Tesseract OCR

---

## Project Structure

```
docuwise/
├── backend/
│   ├── main.py           # FastAPI app
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── App.jsx       # Main React component
    │   ├── index.css     # Styles
    │   └── main.jsx      # Entry point
    ├── index.html
    ├── package.json
    └── vite.config.js
```

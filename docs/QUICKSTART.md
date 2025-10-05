# KnowledgeScout - Quick Start Guide

## 🚀 Getting Started in 5 Minutes

This guide will get KnowledgeScout up and running quickly with AI-powered document Q&A.

---

## Prerequisites

- Docker & Docker Compose (recommended)
- OR Python 3.8+ and Node.js 16+ and PostgreSQL 16 with pgvector
- **OpenAI API Key** (required for embeddings)
- **OpenRouter API Key** (required for LLM responses)

---

## Option 1: Docker Compose (Easiest)

### Step 1: Get API Keys

1. **OpenAI API Key**: https://platform.openai.com/api-keys
2. **OpenRouter API Key**: https://openrouter.ai/keys

### Step 2: Configure Environment

```bash
cd kno-sco

# Create .env file in root directory
echo "OPENAI_API_KEY=your_openai_key_here" > .env
echo "OPENROUTER_API_KEY=your_openrouter_key_here" >> .env
```

### Step 3: Start the Application

```bash
docker-compose up --build
```

This starts:
- PostgreSQL 16 with pgvector on port 5432
- Backend API on port 8000 (with auto-initialization and sample data)
- Frontend on port 3000

### Step 4: Wait for Services

```bash
# Watch backend logs for initialization
docker-compose logs -f backend
```

Wait for:
- "Database connection pool created"
- "Database initialized successfully"
- "Uvicorn running on http://0.0.0.0:8000"

This typically takes 10-30 seconds on first run.

### Step 5: Access the Application

- **Frontend**: http://localhost:3000
  - Documents page: Upload and manage files
  - Ask page: Query your documents with AI
  - Admin page: System health and stats
  
- **Backend API**: http://localhost:8000
  - Interactive docs: http://localhost:8000/docs
  - Health check: http://localhost:8000/api/health

### Step 6: Test the System

```bash
# Health check
curl http://localhost:8000/api/health
# Expected: {"status":"healthy","timestamp":"..."}

# Get metadata
curl http://localhost:8000/api/_meta
# Expected: API info and endpoints

# List documents (should show 2 sample documents)
curl http://localhost:8000/api/docs
# Expected: Array with "FastAPI Documentation" and "Machine Learning Basics"

# Ask a question (tests full AI pipeline)
curl -X POST http://localhost:8000/api/ask \
  -H "Content-Type: application/json" \
  -d '{"query": "What is machine learning?", "k": 5}'
# Expected: AI-generated answer with page references and sources
```

---

## Option 2: Manual Setup

### Step 1: Get API Keys

1. **OpenAI API Key**: https://platform.openai.com/api-keys
2. **OpenRouter API Key**: https://openrouter.ai/keys

### Step 2: Start PostgreSQL

Ensure PostgreSQL 16 with pgvector is running:

```bash
# Using Docker for database only
docker run -d \
  --name knowledgescout-db \
  -p 5432:5432 \
  -e POSTGRES_DB=knowledgescout \
  -e POSTGRES_USER=postgres \
  -e POSTGRES_PASSWORD=password \
  pgvector/pgvector:pg16
```

### Step 3: Setup Backend

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Create .env file
echo "OPENAI_API_KEY=your_openai_key_here" > .env
echo "OPENROUTER_API_KEY=your_openrouter_key_here" >> .env
echo "DATABASE_URL=postgresql://postgres:password@localhost:5432/knowledgescout" >> .env

# Initialize database (creates tables and sample data)
python database.py

# Start server
python main.py
```

Backend runs on: http://localhost:8000

### Step 4: Setup Frontend

```bash
cd frontend

# Install dependencies
npm install

# (Optional) Create .env file
echo "REACT_APP_API_URL=http://localhost:8000" > .env

# Start development server
npm start
```

Frontend runs on: http://localhost:3000

# Start development server
npm start
```

Frontend runs on: http://localhost:3000

---

## 📝 First Steps After Installation

### 1. Explore Sample Data

The system includes 2 pre-loaded sample documents:

**Public Document:**
```bash
curl http://localhost:8000/api/docs/sample-doc-1
# Returns: "FastAPI Documentation" details
```

**Private Document (requires token):**
```bash
# Without token (will fail)
curl http://localhost:8000/api/docs/sample-doc-2
# Expected: 403 Forbidden

# With token (will succeed)
curl "http://localhost:8000/api/docs/sample-doc-2?token=sample-share-token-123"
# Expected: "Machine Learning Basics" details
```

### 2. Upload Your First Document

**Via API:**
```bash
curl -X POST http://localhost:8000/api/docs \
  -F "file=@mydocument.pdf" \
  -F "title=My First Document" \
  -F "description=Testing the AI-powered Q&A system" \
  -F "is_public=true"
# Expected: Document details with ID and share_token
```

**Via Frontend:**
1. Go to http://localhost:3000/docs
2. Fill in the title and description
3. Select your file (PDF, DOCX, XLSX, or TXT - max 10MB)
4. Choose public/private visibility
5. Click "Upload Document"
6. Wait for processing (text extraction → chunking → embedding generation)

### 3. Ask Your First Question

**Via API (standard response):**
```bash
curl -X POST http://localhost:8000/api/ask \
  -H "Content-Type: application/json" \
  -d '{
    "query": "What is machine learning?",
    "k": 5
  }'
# Expected: AI-generated answer with page references and source documents
```

**Via API (streaming response):**
```bash
curl -X POST http://localhost:8000/api/ask/stream \
  -H "Content-Type: application/json" \
  -d '{
    "query": "What is machine learning?",
    "k": 5
  }'
# Expected: Real-time streaming answer via Server-Sent Events
```

**Via Frontend:**
1. Go to http://localhost:3000/ask
2. Type your question in the text area
3. Select number of sources to retrieve (1, 3, 5, or 10)
4. Click "Ask"
5. Watch the AI-generated answer stream in real-time
6. Review page references and source documents below the answer

**Look for:**
- AI-generated contextual answer
- Page numbers referenced in the answer
- Source document details with relevance scores
- Snippets from the actual pages cited

### 4. Check Admin Dashboard

Visit http://localhost:3000/admin to view:
- **System Health**: Status and timestamp
- **Index Statistics**: Total documents and embeddings
- **System Information**: API version and endpoints
- **Rebuild Index**: Regenerate all embeddings (useful after bulk uploads)

---

## 🧪 Verify All Features

### Test Pagination
```bash
# Get first 5 documents
curl "http://localhost:8000/api/docs?limit=5&offset=0"

# Get next 5 documents
curl "http://localhost:8000/api/docs?limit=5&offset=5"

# Expected: Different documents in each response
```

### Test Query Caching
Run the same query twice within 60 seconds:

```bash
# First query - generates fresh answer
curl -X POST http://localhost:8000/api/ask \
  -H "Content-Type: application/json" \
  -d '{"query": "test query", "k": 3}'
# Expected: "cached": false

# Second query within 60 seconds - returns cached result
curl -X POST http://localhost:8000/api/ask \
  -H "Content-Type: application/json" \
  -d '{"query": "test query", "k": 3}'
# Expected: "cached": true, instant response
```

### Test Private Document Access

```bash
# Access without token (should fail)
curl http://localhost:8000/api/docs/sample-doc-2
# Expected: {"detail":"Access denied. Valid share token required for private documents."}

# Access with correct token (should succeed)
curl "http://localhost:8000/api/docs/sample-doc-2?token=sample-share-token-123"
# Expected: Full document details returned
```

### Test Page References

Upload a multi-page PDF and ask a question. The AI answer should include:

```
Based on the documents:

[AI-generated contextual answer...]

Sources: 3 relevant document(s) found...

1. Document Title - page 3 - 85.2% relevance
2. Document Title - page 5 - 78.9% relevance
3. Document Title - page 1 - 72.4% relevance
```

### Test Document Deletion

```bash
# Upload a test document
RESPONSE=$(curl -s -X POST http://localhost:8000/api/docs \
  -F "file=@test.txt" \
  -F "title=Test Delete" \
  -F "is_public=true")

# Extract document ID
DOCID=$(echo $RESPONSE | grep -o '"id":"[^"]*"' | cut -d'"' -f4)

# Delete it
curl -X DELETE "http://localhost:8000/api/docs/$DOCID"
# Expected: {"message":"Document deleted successfully","id":"..."}

# Verify it's gone
curl "http://localhost:8000/api/docs/$DOCID"
# Expected: {"detail":"Document not found"}
```

### Test Streaming Response

```bash
curl -X POST http://localhost:8000/api/ask/stream \
  -H "Content-Type: application/json" \
  -d '{"query": "What is machine learning?", "k": 5}'

# Expected: Server-Sent Events stream like:
# data: {"type":"sources","data":[...]}
# data: {"type":"token","data":"Machine"}
# data: {"type":"token","data":" learning"}
# ...
# data: {"type":"done","cached":false}
```

---

## 🔧 Troubleshooting

### Backend won't start

**Error:** "Module not found"
```bash
cd backend
pip install -r requirements.txt
```

**Error:** "Database connection failed"
- Ensure PostgreSQL is running on port 5432
- Check DATABASE_URL environment variable
- Wait for Docker health check to pass (up to 30 seconds)
- Check logs: `docker-compose logs db`

**Error:** "OpenAI API key not set" or "OpenRouter API key not set"
- Ensure .env file exists with both API keys
- Restart backend: `docker-compose restart backend`
- Verify keys are valid and have credits

### Frontend won't start

**Error:** "Dependencies missing"
```bash
cd frontend
rm -rf node_modules package-lock.json
npm install
```

**Error:** "Cannot connect to backend"
- Ensure backend is running on port 8000
- Check REACT_APP_API_URL in .env (defaults to localhost:8000)
- Verify CORS settings allow frontend origin

### Can't upload files

**Error:** "File too large"
- Maximum file size is 10MB
- Compress your file or split into smaller parts

**Error:** "Unsupported file type"
- Supported formats: PDF, DOCX, XLSX, TXT
- Convert your file to a supported format
- Check mime type is recognized

### Questions return no results

**Issue:** "No relevant documents found"
- Ensure documents are uploaded successfully
- Check index stats: `curl http://localhost:8000/api/index/stats`
- Try rebuilding the index: `curl -X POST http://localhost:8000/api/index/rebuild`
- Verify embeddings were generated (check logs)

**Issue:** "Error generating LLM response"
- Check OpenRouter API key is valid and has credits
- Verify network connectivity
- Check backend logs for detailed error messages

### Slow first query

**Note:** First embedding generation may take a few seconds
- OpenAI API call required for each query
- Subsequent identical queries use 60-second cache
- Expect 2-5 second response time for uncached queries
- Streaming responses show progress in real-time

### Docker issues

**Error:** "Port already in use"
```bash
# Check what's using the port
netstat -ano | findstr :8000  # Windows
lsof -i :8000  # Linux/Mac

# Stop conflicting service or change port in docker-compose.yml
```

**Issue:** "Out of disk space"
```bash
# Clean up Docker
docker system prune -a --volumes

# Remove old images
docker-compose down -v
```

---

## 📊 System Resources

**Minimum Requirements:**
- 4GB RAM (8GB recommended for LLM responses)
- 2GB disk space (for Docker images and data)
- Docker: 2 CPU cores
- Internet connection (for OpenAI and OpenRouter API calls)

**API Costs:**
- OpenAI embeddings: ~$0.00002 per 1000 tokens (very cheap)
- OpenRouter Llama 3.3 70B: FREE tier available
- Typical document (10 pages): ~$0.001 in embedding costs
- Typical question: ~$0.0001 in embedding costs

**Performance Metrics:**
- Startup time: 10-30 seconds (first run)
- Document upload: 1-10 seconds (depends on size)
- Embedding generation: 0.5-2 seconds per page
- Query response: 2-5 seconds (uncached, with LLM generation)
- Query response: <100ms (cached)
- Streaming: First token in ~1-2 seconds

---

## 🎯 Key URLs

| Service | URL | Purpose |
|---------|-----|---------|
| Frontend | http://localhost:3000 | User interface (Documents, Ask, Admin) |
| Backend API | http://localhost:8000 | REST API endpoints |
| API Docs | http://localhost:8000/docs | Interactive Swagger UI |
| Health Check | http://localhost:8000/api/health | System status check |
| Metadata | http://localhost:8000/api/_meta | API information |
| Hackathon Info | http://localhost:8000/.well-known/hackathon.json | Submission details |

---

## 📚 Next Steps

1. **Read the Documentation:**
   - [README.md](../README.md) - Complete project overview
   - [ARCHITECTURE.md](./ARCHITECTURE.md) - System design and technical details
   - Review API endpoints: http://localhost:8000/docs

2. **Explore the Code:**
   - `backend/main.py` - Main API logic, endpoints, LLM integration
   - `backend/database.py` - Database schema and initialization
   - `frontend/src/pages/AskPage.js` - Q&A interface with streaming
   - `frontend/src/pages/DocsPage.js` - Document management UI
   - `frontend/src/pages/AdminPage.js` - Admin dashboard

3. **Customize the System:**
   - Modify embedding model in `main.py` (line 56: `get_embedding()`)
   - Adjust chunk size in `main.py` (line 39-44: `RecursiveCharacterTextSplitter`)
   - Change cache TTL in `main.py` (line 672: `timedelta(seconds=60)`)
   - Switch LLM model in `main.py` (line 37: `OPENROUTER_MODEL`)
   - Customize UI styling in `frontend/src/index.css`

4. **Advanced Features:**
   - Implement user authentication (add auth middleware)
   - Add rate limiting (use slowapi or similar)
   - Enable multi-language support (modify embeddings pipeline)
   - Add document versioning (extend database schema)
   - Implement full-text search alongside vector search

---

## 🆘 Getting Help

**Check Logs:**
```bash
# All services
docker-compose logs

# Backend only
docker-compose logs backend

# Frontend only
docker-compose logs frontend

# Database only
docker-compose logs db

# Follow logs in real-time
docker-compose logs -f backend
```

**Common Commands:**
```bash
# Restart services
docker-compose restart

# Stop everything
docker-compose down

# Remove volumes (fresh start, deletes all data)
docker-compose down -v

# Rebuild from scratch
docker-compose up --build --force-recreate

# Run backend directly (for debugging)
cd backend && python main.py

# Run frontend directly (for debugging)
cd frontend && npm start
```

**Debug Mode:**
```bash
# Enable verbose logging in backend
# Edit backend/main.py, line 22:
logging.basicConfig(level=logging.DEBUG)

# Check database directly
docker exec -it knowledgescout-db-1 psql -U postgres -d knowledgescout
# Then run SQL: SELECT * FROM documents;
```

---

## ✅ Success Checklist

- [ ] Docker containers running (3 services: db, backend, frontend)
- [ ] Health check returns `{"status":"healthy"}`
- [ ] Sample documents appear at http://localhost:3000/docs
- [ ] Can upload a new document successfully
- [ ] Can ask a question and get AI-generated answer
- [ ] Answer includes page references and source documents
- [ ] Cached query shows `"cached": true` in response
- [ ] Private doc requires token for access
- [ ] Pagination works with limit/offset parameters
- [ ] Can delete documents successfully
- [ ] Streaming endpoint delivers real-time responses
- [ ] Admin dashboard shows correct statistics

---

**You're all set! Happy exploring with AI-powered document Q&A! 🚀**

For more information, see:
- [README.md](../README.md) - Full project documentation
- [ARCHITECTURE.md](./ARCHITECTURE.md) - Technical architecture details

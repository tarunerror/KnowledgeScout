# KnowledgeScout

A modern document upload and Q&A system with vector search capabilities, built with FastAPI, React, and PostgreSQL with pgvector. Upload documents and ask questions with **AI-powered responses and precise page-level source references**.

## ✨ Features

- 📄 **Document Upload**: Support for PDF, DOCX, XLSX, and TXT files (max 10MB)
- 🔍 **Vector Search**: Advanced semantic similarity search using OpenAI text-embedding-3-small (1536 dimensions)
- 🤖 **AI-Powered Q&A**: Get intelligent answers using Meta's Llama 3.3 70B Instruct model via OpenRouter
- 📍 **Page References**: All answers include valid page numbers from source documents
- 💾 **Query Caching**: 60-second cache for improved performance
- 🔒 **Document Sharing**: Private documents with shareable tokens
- 📊 **Admin Dashboard**: System health monitoring and index management
- ⚡ **Pagination**: Efficient document listing with limit/offset support
- 🎯 **Context-Aware**: LangChain RecursiveCharacterTextSplitter for optimal chunking (1000 char chunks, 200 overlap)
- 🌊 **Streaming Responses**: Real-time answer streaming via Server-Sent Events

## 🏗️ Architecture

KnowledgeScout follows a modern full-stack architecture with:

- **Backend**: FastAPI (Python 3.8+) with async/await for high performance
- **Frontend**: React 18 with Tailwind CSS for responsive UI
- **Database**: PostgreSQL 16 with pgvector extension for vector similarity search
- **Embeddings**: OpenAI text-embedding-3-small (1536 dimensions) for accurate semantic search
- **LLM**: Meta Llama 3.3 70B Instruct (via OpenRouter) for intelligent response generation
- **Text Processing**: LangChain RecursiveCharacterTextSplitter (1000 char chunks, 200 overlap)
- **Document Processing**: pypdf, python-docx, openpyxl for text extraction with page tracking

**Key Design Principles:**
- AI-powered responses provide comprehensive, contextual answers based on document content
- Every answer includes valid page references from source documents
- Streaming support for real-time response delivery via Server-Sent Events
- 60-second query caching prevents redundant processing
- Private documents require share-token validation for access
- Pagination prevents overwhelming large document lists
- IVFFlat vector indexing for efficient similarity search

📖 See [ARCHITECTURE.md](./docs/ARCHITECTURE.md) for detailed system design

## 🚀 Quick Start

### Prerequisites

- Docker & Docker Compose (recommended)
- OR Python 3.8+ (tested with 3.11+) and Node.js 16+
- PostgreSQL 16 with pgvector extension (if not using Docker)
- **OpenAI API Key** (required for embeddings)
- **OpenRouter API Key** (required for LLM responses)

### Setup API Keys

1. **Get OpenAI API Key**: https://platform.openai.com/api-keys
2. **Get OpenRouter API Key**: https://openrouter.ai/keys

3. **Create `.env` file** in the backend directory:
```bash
cd backend
# Create .env file
echo "OPENAI_API_KEY=your_openai_key_here" > .env
echo "OPENROUTER_API_KEY=your_openrouter_key_here" >> .env
echo "DATABASE_URL=postgresql://postgres:password@localhost:5432/knowledgescout" >> .env
```

Or for Docker Compose, create `.env` in the root directory with:
```
OPENAI_API_KEY=your_openai_key_here
OPENROUTER_API_KEY=your_openrouter_key_here
```

### Option 1: Docker Compose (Recommended)

```bash
# Clone or navigate to the repository
cd KnowledgeScout

# Create .env file in root directory with your API keys
echo "OPENAI_API_KEY=your_openai_key_here" > .env
echo "OPENROUTER_API_KEY=your_openrouter_key_here" >> .env

# Start all services (PostgreSQL, Backend, Frontend)
docker-compose up --build

# Wait for services to be ready (check logs)
# Database will initialize automatically with sample data

# Access the application:
# Frontend: http://localhost:3000
# Backend API: http://localhost:8000
# API Docs: http://localhost:8000/docs
```

### Option 2: Manual Setup

#### Backend Setup

```bash
cd backend

# Install dependencies
pip install -r requirements.txt

# Create .env file with your API keys
echo "OPENAI_API_KEY=your_openai_key_here" > .env
echo "OPENROUTER_API_KEY=your_openrouter_key_here" >> .env
echo "DATABASE_URL=postgresql://postgres:password@localhost:5432/knowledgescout" >> .env

# Ensure PostgreSQL 16 with pgvector is running
# Initialize database (creates tables and sample data)
python database.py

# Start the server
python main.py
```

Backend runs on: http://localhost:8000

#### Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Create .env file (optional, defaults to localhost:8000)
echo "REACT_APP_API_URL=http://localhost:8000" > .env

# Start development server
npm start
```

Frontend runs on: http://localhost:3000

## 📚 API Documentation

### Core Endpoints

**Health & Metadata:**
- `GET /api/health` - System health check
- `GET /api/_meta` - API metadata and version info
- `GET /.well-known/hackathon.json` - Hackathon submission details

**Documents:**
- `POST /api/docs` - Upload document (multipart/form-data: file, title, description, is_public)
- `GET /api/docs?limit=10&offset=0` - List documents with pagination
- `GET /api/docs/:id?token=` - Get document details (token required for private docs)
- `DELETE /api/docs/:id` - Delete document and all its embeddings

**Search & Q&A:**
- `POST /api/ask {query, k}` - Ask question, get answer with page references and sources
- `POST /api/ask/stream` - Stream answer in real-time via Server-Sent Events

**Index Management:**
- `POST /api/index/rebuild` - Rebuild vector search index from all documents
- `GET /api/index/stats` - Get index statistics (document count, embedding count)

### Sample Requests

**Upload a document:**
```bash
curl -X POST http://localhost:8000/api/docs \
  -F "file=@document.pdf" \
  -F "title=Research Paper" \
  -F "description=My research findings" \
  -F "is_public=true"
```

**Ask a question:**
```bash
curl -X POST http://localhost:8000/api/ask \
  -H "Content-Type: application/json" \
  -d '{
    "query": "What are the main findings?",
    "k": 5
  }'
```

**List documents with pagination:**
```bash
curl "http://localhost:8000/api/docs?limit=20&offset=0"
```

**Delete a document:**
```bash
curl -X DELETE http://localhost:8000/api/docs/sample-doc-1
```

**Stream an answer:**
```bash
curl -X POST http://localhost:8000/api/ask/stream \
  -H "Content-Type: application/json" \
  -d '{
    "query": "What are the main findings?",
    "k": 5
  }'
```

## 🔑 Key Constraints & Features

✅ **Core Features:**
- ✅ Answers reference **real page numbers** from source documents
- ✅ Pagination works with `limit` and `offset` parameters (default limit: 10, max: 100)
- ✅ Cached queries flagged with `cached: true` in response (60-second TTL)
- ✅ Private docs require share-token validation for access
- ✅ AI-powered responses using Llama 3.3 70B Instruct via OpenRouter
- ✅ Streaming support for real-time answer delivery
- ✅ Vector similarity search using OpenAI embeddings (1536 dimensions)
- ✅ Document processing with page tracking (PDF, DOCX, XLSX, TXT)
- ✅ LangChain text splitting (1000 char chunks, 200 overlap)

**Technical Constraints:**
- **File Size Limit**: 10MB maximum per upload
- **Cache TTL**: 60 seconds for query results
- **Embedding Model**: OpenAI text-embedding-3-small (1536 dimensions)
- **LLM Model**: Meta Llama 3.3 70B Instruct (via OpenRouter)
- **Vector Index**: IVFFlat with cosine distance (100 lists)
- **Database**: PostgreSQL 16 with pgvector extension

## 🗂️ Seed Data

The system automatically creates 2 sample documents on first initialization:

1. **"FastAPI Documentation"** (Public)
   - ID: `sample-doc-1`
   - Content: "FastAPI is a modern, fast web framework for building APIs with Python 3.7+ based on standard Python type hints."
   - Accessible without token
   - Already indexed with embeddings

2. **"Machine Learning Basics"** (Private)
   - ID: `sample-doc-2`
   - Content: "Machine learning is a subset of artificial intelligence that enables computers to learn and make decisions without being explicitly programmed."
   - Share token: `sample-share-token-123`
   - Access via: `GET /api/docs/sample-doc-2?token=sample-share-token-123`
   - Already indexed with embeddings

## 🧪 Testing the System

1. **Health Check:**
```bash
curl http://localhost:8000/api/health
# Expected: {"status":"healthy","timestamp":"..."}
```

2. **Upload Test Document:**
```bash
curl -X POST http://localhost:8000/api/docs \
  -F "file=@test.pdf" \
  -F "title=Test Document" \
  -F "is_public=true"
# Expected: Returns document details with ID and share_token
```

3. **Ask Question:**
```bash
curl -X POST http://localhost:8000/api/ask \
  -H "Content-Type: application/json" \
  -d '{"query": "What is this document about?", "k": 3}'
# Expected: Returns answer with page references and sources
```

4. **Test Caching (run same query twice):**
```bash
# First query - will generate answer
curl -X POST http://localhost:8000/api/ask \
  -H "Content-Type: application/json" \
  -d '{"query": "What is machine learning?", "k": 5}'
# Expected: "cached": false

# Second query within 60 seconds
curl -X POST http://localhost:8000/api/ask \
  -H "Content-Type: application/json" \
  -d '{"query": "What is machine learning?", "k": 5}'
# Expected: "cached": true
```

5. **Check Stats:**
```bash
curl http://localhost:8000/api/index/stats
# Expected: {"total_documents": N, "total_embeddings": M, "last_updated": "..."}
```

6. **Test Private Document Access:**
```bash
# Without token (should fail)
curl http://localhost:8000/api/docs/sample-doc-2
# Expected: 403 Forbidden

# With token (should succeed)
curl "http://localhost:8000/api/docs/sample-doc-2?token=sample-share-token-123"
# Expected: Returns document details
```

## 📊 System Architecture Notes

**Vector Search Implementation:**
- OpenAI text-embedding-3-small model (1536 dimensions)
- IVFFlat index for efficient similarity search (100 lists)
- Cosine distance for relevance scoring
- Top-K retrieval with configurable result count

**Text Processing Pipeline:**
- Document upload → Text extraction (PDF/DOCX/XLSX/TXT)
- Page-level tracking during extraction
- LangChain RecursiveCharacterTextSplitter (1000 char chunks, 200 overlap)
- Embedding generation per chunk via OpenAI API
- Vector storage in PostgreSQL with pgvector

**LLM Response Generation:**
- Uses Meta Llama 3.3 70B Instruct via OpenRouter
- Context window includes top-K relevant chunks
- Streaming support via Server-Sent Events
- Fallback to extractive answers on LLM failure

**Pagination Implementation:**
- Uses LIMIT/OFFSET SQL queries
- Default: 10 results, max 100 per request
- Enables efficient browsing of large document collections

**Caching Strategy:**
- Cache key based on `hash(query)` + k parameter
- UPSERT operation for idempotent cache updates
- Automatic expiration after 60 seconds
- Responses include `cached` flag

**Access Control:**
- Public documents: Visible to all, returned in GET /api/docs listings
- Private documents: Also returned in listings with share_token for sharing
- Share token required for private document access via GET /api/docs/:id
- Share tokens generated as UUIDs on upload

**Page Reference System:**
- Text extraction tracks source page numbers per page
- Each chunk stores its page_number in embeddings table
- Answers include page citations from relevant sources
- Snippets show actual text from referenced pages

## 🛠️ Technology Stack

**Backend:**
- FastAPI 0.104.1+
- Python 3.8+ (tested with 3.11+)
- PostgreSQL 16 with pgvector extension
- asyncpg for async database operations
- OpenAI API (text-embedding-3-small)
- OpenRouter API (Meta Llama 3.3 70B Instruct)
- LangChain (RecursiveCharacterTextSplitter)
- pypdf, python-docx, openpyxl for document processing
- httpx for async HTTP requests

**Frontend:**
- React 18.2.0
- React Router v6.8.1
- Axios 1.3.4 for API calls
- Tailwind CSS 3.2.7
- Lucide React icons
- React Markdown 8.0.7
- PostCSS & Autoprefixer

**Infrastructure:**
- Docker & Docker Compose
- PostgreSQL 16 (pgvector/pgvector:pg16 image)
- Nginx (for production serving)
- Connection pooling (asyncpg)
- Health checks and retry logic

## 📁 Project Structure

```
KnowledgeScout/
├── backend/
│   ├── main.py              # FastAPI application
│   ├── database.py          # Database initialization
│   ├── requirements.txt     # Python dependencies
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/           # DocsPage, AskPage, AdminPage
│   │   ├── components/      # Navbar
│   │   ├── services/        # API client
│   │   └── App.js
│   ├── package.json
│   └── Dockerfile
├── docs/
│   ├── ARCHITECTURE.md      # System architecture (100-200 words)
│   └── API_DOCUMENTATION.md # Complete API reference
├── docker-compose.yml
└── README.md               # This file
```

## 🎯 Hackathon Submission Checklist

- ✅ `/api/health`, `/api/_meta`, `/.well-known/hackathon.json` - All live & correct
- ✅ API list with sample requests - See API_DOCUMENTATION.md
- ✅ Credentials & seed data - Listed above
- ✅ Notes on pagination, idempotency, rate limits - Documented
- ✅ Architecture note (100-200 words) - See ARCHITECTURE.md
- ✅ Answers reference **valid page numbers** - Implemented with page tracking
- ✅ Pagination works - LIMIT/OFFSET implemented
- ✅ Cached queries flagged - `cached: true` in responses
- ✅ Private docs hidden - Share-token validation required

## 🐛 Troubleshooting

**Database connection issues:**
- Ensure PostgreSQL is running with pgvector extension
- Check DATABASE_URL environment variable
- Wait for health check to pass before connecting

**Frontend can't connect to backend:**
- Verify backend is running on port 8000
- Check CORS settings in main.py
- Set REACT_APP_API_URL if needed

**Embeddings not working:**
- First run downloads the embedding model (~80MB)
- Ensure internet connection for initial download
- Check disk space for model storage

## 📝 License

MIT License - See LICENSE file for details

## 🤝 Contributing

This is a hackathon submission project. For improvements or issues, please open a GitHub issue.

---

**Built for the KnowledgeScout Hackathon Challenge** 🚀
*Document Q&A with precise page references, caching, and access control*
   ```bash
   python main.py
   ```

The API will be available at `http://localhost:8000`

### Frontend Setup

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install Node.js dependencies:
   ```bash
   npm install
   ```

3. Start the React development server:
   ```bash
   npm start
   ```

The application will be available at `http://localhost:3000`

## API Documentation

### Core Endpoints

#### Document Management
- `POST /api/docs` - Upload a new document (multipart form data)
- `GET /api/docs` - List documents with pagination
- `GET /api/docs/:id` - Get specific document details

#### Search & Q&A
- `POST /api/ask` - Ask questions about documents
  ```json
  {
    "query": "What is machine learning?",
    "k": 5
  }
  ```

#### Index Management
- `POST /api/index/rebuild` - Rebuild search index
- `GET /api/index/stats` - Get index statistics

#### System Health
- `GET /api/health` - Health check endpoint
- `GET /api/_meta` - System metadata
- `GET /.well-known/hackathon.json` - Project information

### Sample API Usage

#### Upload Document
```bash
curl -X POST "http://localhost:8000/api/docs" \
  -F "file=@document.pdf" \
  -F "title=My Document" \
  -F "description=A sample document" \
  -F "is_public=false"
```

#### Ask Question
```bash
curl -X POST "http://localhost:8000/api/ask" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "What are the main topics covered?",
    "k": 3
  }'
```

## Configuration

### Environment Variables

Create a `.env` file in the backend directory:

```env
DATABASE_URL=postgresql://username:password@localhost:5432/knowledgescout
OPENAI_API_KEY=your_openai_key_here  # For better embeddings
```

### Database Schema

The application uses the following main tables:

- `documents` - Document metadata and content
- `document_embeddings` - Vector embeddings for search
- `query_cache` - Cached query results

## Development

### Project Structure

```
knowledgescout/
├── backend/
│   ├── main.py           # FastAPI application
│   ├── database.py       # Database setup and models
│   └── requirements.txt  # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/   # React components
│   │   ├── pages/        # Page components
│   │   └── services/     # API services
│   └── package.json      # Node.js dependencies
└── docs/                 # Documentation
```

### Key Implementation Details

#### Vector Search
- Uses pgvector for efficient similarity search
- Supports configurable embedding dimensions
- Implements cosine similarity for relevance scoring

#### Query Caching
- 60-second TTL for query results
- Reduces computation load and improves response times
- Automatic cache invalidation

#### Document Processing
- Text extraction from multiple formats
- Chunking for better search granularity
- Embedding generation for semantic search

## Performance Considerations

- **Pagination**: Implemented for large document collections
- **Idempotency**: Safe to retry failed operations
- **Rate Limiting**: Consider implementing for production
- **Connection Pooling**: AsyncPG for database efficiency

## Deployment

### Backend Deployment

1. Set production environment variables
2. Use a production WSGI server (e.g., Gunicorn)
3. Configure reverse proxy (nginx)
4. Set up monitoring and logging

### Frontend Deployment

1. Build the React application: `npm run build`
2. Serve static files with nginx or similar
3. Configure CORS appropriately

### Database Setup

1. Create PostgreSQL database
2. Install pgvector extension
3. Run database migrations
4. Configure connection pooling

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For questions or issues, please open an issue in the repository.

---

Built with ❤️ using FastAPI, React, and PostgreSQL

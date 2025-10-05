# KnowledgeScout Architecture

## System Overview

KnowledgeScout is a modern document Q&A system that enables users to upload documents, automatically indexes them using OpenAI vector embeddings, and provides intelligent question-answering with AI-generated responses and precise page-level source references. The system leverages Meta's Llama 3.3 70B Instruct model for response generation and supports real-time streaming answers.

## Core Components

### Backend (FastAPI + PostgreSQL)
- **FastAPI Server**: Async REST API handling document uploads, search queries, and administrative functions with full async/await support
- **PostgreSQL + pgvector**: Stores documents, metadata, and 1536-dimensional vector embeddings for semantic search
- **OpenAI Embeddings**: Uses 'text-embedding-3-small' model for generating document and query embeddings
- **LLM Integration**: Meta Llama 3.3 70B Instruct (via OpenRouter) for intelligent answer generation
- **LangChain Processing**: RecursiveCharacterTextSplitter (1000 char chunks, 200 overlap) for optimal context
- **Document Processing Pipeline**: Extracts text from PDF, DOCX, XLSX, and TXT files with page tracking

### Frontend (React + Tailwind)
- **React SPA**: Three main pages - Documents (/docs), Ask (/ask), and Admin (/admin)
- **Tailwind CSS**: Modern, responsive UI components with gradient backgrounds and animations
- **Axios**: HTTP client for API communication with interceptors for error handling
- **React Markdown**: Renders formatted LLM responses
- **Streaming Support**: Real-time answer display via Server-Sent Events

### Data Flow
1. **Document Upload**: File → Text Extraction → Page Tracking → LangChain Chunking → OpenAI Embedding Generation → Vector DB Storage
2. **Query Processing**: Question → OpenAI Query Embedding → Vector Similarity Search → Top-K Retrieval → LLM Context Assembly → Llama 3.3 Answer Generation → 60s Cache
3. **Streaming Flow**: Question → Context Retrieval → Server-Sent Events Stream → Real-time Token Display → Cache Storage
4. **Access Control**: All documents returned in listings with share_tokens; private docs require token validation for access

## Key Features

### Document Management
- Multi-format support (PDF, DOCX, XLSX, TXT) with automatic text extraction
- Page-level content tracking for accurate source referencing
- Public/Private access control with shareable tokens
- Pagination support (limit/offset, default 10, max 100) for document listing
- Automatic embedding generation on upload
- Cascade deletion of embeddings when documents are deleted

### Vector Search & Q&A
- Semantic search using cosine similarity on 1536-dim OpenAI embeddings
- Top-K document chunk retrieval with relevance scoring
- **AI-powered answer generation** using Meta Llama 3.3 70B Instruct via OpenRouter
- **Page-level source citations** - every answer references specific pages
- **Streaming support** - real-time answer delivery via Server-Sent Events
- Context assembly from multiple relevant chunks for comprehensive answers
- Extractive answering fallback showing snippets from source documents

### Performance Optimizations
- **60-second query cache** with automatic cache key generation based on query hash
- Connection pooling for database efficiency (min 1, max 10 connections)
- Async operations throughout the stack for high concurrency
- IVFFlat indexing on embeddings for fast similarity search (100 lists)
- Retry logic with exponential backoff for database connections
- Streaming responses reduce time-to-first-token

### Compliance & Constraints
- Max file size: 10MB per upload
- Cache TTL: 60 seconds for query results
- Private documents: Require share-token validation for access
- **Valid page references**: All answers include actual page numbers from source documents
- Idempotent operations (DELETE, cache UPSERT)
- CORS configured for local development (localhost:3000)

## API Endpoints

**Health & Meta:**
- GET /api/health - System health check with timestamp
- GET /api/_meta - API metadata and available endpoints
- GET /.well-known/hackathon.json - Hackathon submission details

**Documents:**
- POST /api/docs - Upload document (multipart/form-data: file, title, description, is_public)
- GET /api/docs?limit=&offset= - List all documents (both public and private) with pagination
- GET /api/docs/:id?token= - Get document details (token required for private docs)
- DELETE /api/docs/:id - Delete document and all embeddings (cascade)

**Search & Q&A:**
- POST /api/ask - Ask question {query, k} - returns AI-generated answer with page references
- POST /api/ask/stream - Stream answer in real-time via Server-Sent Events

**Index Management:**
- POST /api/index/rebuild - Rebuild entire vector search index from all documents
- GET /api/index/stats - Index statistics (total documents, embeddings, last updated)

## Database Schema

**documents**: Stores document metadata and binary content
- id TEXT PRIMARY KEY - Unique document identifier (UUID)
- title TEXT NOT NULL - Document title
- description TEXT - Optional description
- filename TEXT NOT NULL - Original filename
- file_size INTEGER NOT NULL - Size in bytes
- mime_type TEXT NOT NULL - Content type
- content BYTEA NOT NULL - Binary file content
- is_public BOOLEAN NOT NULL DEFAULT FALSE - Visibility flag
- share_token TEXT UNIQUE - UUID for sharing (generated for all docs)
- created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
- updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()

**document_embeddings**: Stores text chunks with embeddings and page numbers
- id SERIAL PRIMARY KEY
- document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE
- chunk_index INTEGER NOT NULL - Chunk order within document
- page_number INTEGER - Source page number for reference
- content TEXT NOT NULL - Actual text chunk
- embedding vector(1536) NOT NULL - OpenAI embedding vector
- created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
- UNIQUE(document_id, chunk_index) - Prevents duplicate chunks

**query_cache**: Caches Q&A results for 60 seconds
- id SERIAL PRIMARY KEY
- cache_key TEXT NOT NULL UNIQUE - Based on hash(query) + k
- result JSONB NOT NULL - Cached answer and sources
- created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()

**Indexes:**
- idx_query_cache_key ON query_cache(cache_key) - Fast cache lookups
- idx_document_embeddings_vector USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100) - Vector similarity
- idx_documents_created_at ON documents(created_at DESC) - Document sorting
- idx_documents_public ON documents(is_public) - Public document filtering

## Security & Access

- CORS configured for local development (localhost:3000, localhost:5173, wildcard fallback)
- All documents (public and private) returned in GET /api/docs listings with share_tokens
- Private documents require share-token validation on GET /api/docs/:id access
- Input validation on file uploads (size ≤10MB, type checking)
- SQL injection prevention via parameterized queries (asyncpg)
- Share tokens generated as UUIDs on document upload
- Cascade deletion ensures embeddings are removed with documents

## Deployment Notes

- Uses Docker Compose for local development with 3 services (db, backend, frontend)
- Database migrations handled automatically on startup via lifespan context manager
- Seed data created if database is empty (2 sample documents with embeddings)
- Health checks on PostgreSQL before backend starts (10s interval, 5 retries, 30s start period)
- Backend retries database connection up to 5 times with exponential backoff
- Environment variables: DATABASE_URL, OPENAI_API_KEY, OPENROUTER_API_KEY required
- Frontend proxies API requests to backend (REACT_APP_API_URL)

## Technology Stack

**Backend:**
- FastAPI 0.104.1+ (Python 3.8+)
- asyncpg 0.29.0+ for async PostgreSQL
- OpenAI 1.12.0+ for embeddings
- httpx 0.26.0+ for async HTTP (OpenRouter)
- LangChain for text splitting
- pypdf 3.17.0+, python-docx 1.1.0+, openpyxl 3.1.2+

**Frontend:**
- React 18.2.0
- React Router 6.8.1
- Axios 1.3.4
- Tailwind CSS 3.2.7
- Lucide React 0.263.1
- React Markdown 8.0.7

**Database:**
- PostgreSQL 16
- pgvector extension (pgvector/pgvector:pg16)

---
*Architecture designed for intelligent document Q&A with AI-powered responses, streaming support, accurate page references, caching, and access control.*

KnowledgeScout is a document upload and Q&A system that leverages vector search technology to provide intelligent document analysis. The system consists of a FastAPI backend, React frontend, and PostgreSQL database with pgvector extension.

## System Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   React         │    │   FastAPI        │    │   PostgreSQL    │
│   Frontend      │◄──►│   Backend        │◄──►│   Database      │
│                 │    │                  │    │                 │
│ • Document UI   │    │ • REST API       │    │ • Documents     │
│ • Q&A Interface │    │ • Vector Search  │    │ • Embeddings    │
│ • Admin Panel   │    │ • Query Caching  │    │ • Query Cache   │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

## Component Details

### Backend (FastAPI)

#### Core Modules

**API Layer (`main.py`)**
- RESTful API endpoints
- Request/response handling
- CORS configuration
- Error handling and logging

**Database Layer (`database.py`)**
- Connection pool management
- Schema creation and migrations
- Sample data seeding
- pgvector integration

#### Key Features

**Document Processing Pipeline**
1. File upload and validation
2. Text extraction (PDF, DOCX, TXT)
3. Content chunking for better search
4. Embedding generation
5. Vector storage in pgvector

**Vector Search Implementation**
- Cosine similarity search
- Configurable result limits (k parameter)
- Relevance scoring
- Source document mapping

**Query Caching System**
- 60-second TTL for query results
- Automatic cache invalidation
- Performance optimization
- Reduced computation load

### Database Schema

#### Documents Table
```sql
CREATE TABLE documents (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    filename TEXT NOT NULL,
    file_size INTEGER NOT NULL,
    mime_type TEXT NOT NULL,
    content BYTEA NOT NULL,
    is_public BOOLEAN NOT NULL DEFAULT FALSE,
    share_token TEXT UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
```

#### Document Embeddings Table
```sql
CREATE TABLE document_embeddings (
    id SERIAL PRIMARY KEY,
    document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
    chunk_index INTEGER NOT NULL,
    content TEXT NOT NULL,
    embedding vector(128) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE(document_id, chunk_index)
);
```

#### Query Cache Table
```sql
CREATE TABLE query_cache (
    id SERIAL PRIMARY KEY,
    cache_key TEXT NOT NULL UNIQUE,
    result JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
```

### Frontend (React)

#### Component Architecture

**Page Components**
- `DocsPage` - Document upload and management
- `AskPage` - Q&A interface with results display
- `AdminPage` - System administration and monitoring

**Shared Components**
- `Navbar` - Navigation between pages
- API service layer for backend communication

#### State Management

**Local State**
- Form data (upload, query)
- UI state (loading, errors)
- Cached responses

**API Integration**
- Axios-based HTTP client
- Error handling and retry logic
- Request/response interceptors

### Vector Search Implementation

#### Embedding Strategy

**Current Implementation**
- Simple hash-based embeddings (for demonstration)
- 128-dimensional vectors
- MD5-based vector generation

**Production Considerations**
- Integration with OpenAI embeddings API
- SentenceTransformers for local embeddings
- Configurable embedding dimensions
- Batch processing for large documents

#### Search Algorithm

**Similarity Search**
```sql
SELECT d.id, d.title, d.filename,
       de.embedding <=> $1 as distance
FROM documents d
JOIN document_embeddings de ON d.id = de.document_id
ORDER BY distance
LIMIT $2
```

**Relevance Scoring**
- Cosine distance calculation
- Normalized relevance scores (0-1)
- Source ranking and filtering

### Security Considerations

#### Document Access Control

**Private Documents**
- Owner-only access by default
- Share tokens for controlled sharing
- No public listing of private documents

**Public Documents**
- Visible to all users
- No share token required
- Searchable by everyone

#### API Security

**Input Validation**
- File size limits (10MB)
- Content type validation
- SQL injection prevention via parameterized queries

**Rate Limiting**
- Query caching reduces abuse
- Consider implementing rate limits for production

### Performance Optimizations

#### Database Performance

**Indexing Strategy**
- Vector similarity indexes (IVFFlat)
- Document metadata indexes
- Cache key indexes for fast lookups

**Connection Pooling**
- AsyncPG connection pool
- Configurable pool size
- Connection reuse and management

#### Caching Strategy

**Query Result Caching**
- 60-second TTL
- Hash-based cache keys
- Automatic cleanup of expired entries

**Frontend Optimizations**
- React component memoization
- Efficient re-renders
- Loading states and error boundaries

### Deployment Architecture

#### Development Setup

**Local Development**
- SQLite for quick prototyping (if needed)
- Local PostgreSQL instance
- Development API keys and settings

**Docker Development**
- Multi-stage container builds
- Development and production configurations
- Hot reload for both frontend and backend

#### Production Deployment

**Backend Deployment**
- Gunicorn WSGI server
- Nginx reverse proxy
- SSL/TLS encryption
- Environment-based configuration

**Database Deployment**
- Supabase for hosted PostgreSQL
- pgvector extension enabled
- Automated backups and monitoring

**Frontend Deployment**
- Static file serving
- CDN integration
- Compression and optimization

## Scalability Considerations

### Horizontal Scaling

**Backend Scaling**
- Stateless API design
- Multiple worker instances
- Load balancer configuration

**Database Scaling**
- Read replicas for search queries
- Connection pooling at application level
- Query optimization and caching

### Vector Search Scaling

**Index Management**
- Incremental index updates
- Batch processing for large document sets
- Index rebuilding strategies

**Embedding Scaling**
- Async embedding generation
- Queue-based processing
- External embedding service integration

## Monitoring and Observability

### Metrics Collection

**Application Metrics**
- Request/response times
- Error rates and types
- Cache hit/miss ratios
- Document processing statistics

**Database Metrics**
- Query performance
- Connection pool utilization
- Vector search performance
- Storage usage

### Logging Strategy

**Structured Logging**
- JSON-formatted logs
- Correlation IDs for request tracing
- Log aggregation and analysis
- Error tracking and alerting

## Future Enhancements

### Advanced Features

**Enhanced Search**
- Hybrid search (keyword + semantic)
- Multi-language support
- Advanced filtering and faceting

**AI Integration**
- GPT integration for answer generation
- Custom embedding models
- Document summarization

**User Management**
- User authentication and authorization
- Document ownership and sharing
- Collaborative features

### Performance Improvements

**Caching Enhancements**
- Redis integration for distributed caching
- Multi-level caching strategy
- Cache warming for popular queries

**Search Improvements**
- Approximate nearest neighbor search
- Real-time index updates
- Advanced text preprocessing

## Conclusion

KnowledgeScout demonstrates a modern approach to document search and analysis using vector embeddings and semantic search. The architecture provides a solid foundation for building intelligent document management systems while maintaining scalability, security, and performance.

The system successfully implements all required features including document upload, vector search, Q&A functionality, query caching, and administrative controls within a clean, maintainable architecture.
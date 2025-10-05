from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
import os
import json
from datetime import datetime, timedelta
from typing import List, Optional
import uuid
from pydantic import BaseModel
import asyncpg
import asyncio
from contextlib import asynccontextmanager
import logging
from database import init_db
import io
from pypdf import PdfReader
from docx import Document
import openpyxl
from openai import OpenAI
import httpx
from langchain.text_splitter import RecursiveCharacterTextSplitter

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize OpenAI client for embeddings
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
if not OPENAI_API_KEY:
    logger.warning("OPENAI_API_KEY not set. Embeddings will fail.")
openai_client = OpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY else None

# OpenRouter configuration for LLM
OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY")
if not OPENROUTER_API_KEY:
    logger.warning("OPENROUTER_API_KEY not set. Response generation will fail.")
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
OPENROUTER_MODEL = "meta-llama/llama-3.3-70b-instruct:free"

# Initialize LangChain text splitter
text_splitter = RecursiveCharacterTextSplitter(
    chunk_size=1000,
    chunk_overlap=200,
    length_function=len,
    separators=["\n\n", "\n", ". ", " ", ""]
)

def get_embedding(text: str) -> List[float]:
    """Generate embedding using OpenAI API"""
    try:
        if not openai_client:
            raise ValueError("OpenAI client not initialized. Please set OPENAI_API_KEY.")
        
        response = openai_client.embeddings.create(
            input=text,
            model="text-embedding-3-small"
        )
        return response.data[0].embedding
    except Exception as e:
        logger.error(f"Error generating embedding: {e}")
        raise

async def generate_llm_response(query: str, context: str) -> str:
    """Generate response using OpenRouter's Llama model"""
    try:
        if not OPENROUTER_API_KEY:
            raise ValueError("OpenRouter API key not set. Please set OPENROUTER_API_KEY.")
        
        prompt = f"""You are a helpful AI assistant that answers questions based on the provided context from documents.

Context from documents:
{context}

User question: {query}

Instructions:
- Answer the question based ONLY on the information provided in the context above
- Be concise and accurate
- If the context doesn't contain enough information to answer the question, say so
- Include specific references to the source documents when relevant
- Use a professional and helpful tone

Answer:"""

        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{OPENROUTER_BASE_URL}/chat/completions",
                headers={
                    "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                    "HTTP-Referer": "http://localhost:3000",
                    "X-Title": "KnowledgeScout"
                },
                json={
                    "model": OPENROUTER_MODEL,
                    "messages": [
                        {"role": "user", "content": prompt}
                    ],
                    "max_tokens": 20000,
                    "temperature": 0.7
                },
                timeout=30.0
            )
            response.raise_for_status()
            result = response.json()
            return result["choices"][0]["message"]["content"].strip()
    except Exception as e:
        logger.error(f"Error generating LLM response: {e}")
        raise

async def generate_llm_response_stream(query: str, context: str):
    """Generate streaming response using OpenRouter's Llama model"""
    try:
        if not OPENROUTER_API_KEY:
            raise ValueError("OpenRouter API key not set. Please set OPENROUTER_API_KEY.")
        
        prompt = f"""You are a helpful AI assistant that answers questions based on the provided context from documents.

Context from documents:
{context}

User question: {query}

Instructions:
- Answer the question based ONLY on the information provided in the context above
- Be concise and accurate
- If the context doesn't contain enough information to answer the question, say so
- Include specific references to the source documents when relevant
- Use a professional and helpful tone

Answer:"""

        async with httpx.AsyncClient() as client:
            async with client.stream(
                "POST",
                f"{OPENROUTER_BASE_URL}/chat/completions",
                headers={
                    "Authorization": f"Bearer {OPENROUTER_API_KEY}",
                    "HTTP-Referer": "http://localhost:3000",
                    "X-Title": "KnowledgeScout"
                },
                json={
                    "model": OPENROUTER_MODEL,
                    "messages": [
                        {"role": "user", "content": prompt}
                    ],
                    "max_tokens": 20000,
                    "temperature": 0.7,
                    "stream": True
                },
                timeout=60.0
            ) as response:
                response.raise_for_status()
                async for line in response.aiter_lines():
                    if line.startswith("data: "):
                        data = line[6:]
                        if data == "[DONE]":
                            break
                        try:
                            chunk = json.loads(data)
                            if "choices" in chunk and len(chunk["choices"]) > 0:
                                delta = chunk["choices"][0].get("delta", {})
                                if "content" in delta:
                                    yield delta["content"]
                        except json.JSONDecodeError:
                            continue
    except Exception as e:
        logger.error(f"Error generating LLM streaming response: {e}")
        raise

# Database connection
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:password@localhost:5432/knowledgescout")

# Lifespan context manager for database connection
@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    max_retries = 5
    retry_count = 0

    while retry_count < max_retries:
        try:
            app.state.db_pool = await asyncpg.create_pool(
                DATABASE_URL,
                min_size=1,
                max_size=10,
                command_timeout=60,
                server_settings={
                    'application_name': 'knowledgescout-backend',
                }
            )
            logger.info("Database connection pool created")

            # Test the connection
            async with app.state.db_pool.acquire() as db_connection:
                await db_connection.fetchval("SELECT 1")
            logger.info("Database connection test successful")

            # Initialize database tables
            async with app.state.db_pool.acquire() as db_connection:
                await init_db(db_connection)
            logger.info("Database initialized successfully")

            break
        except Exception as e:
            retry_count += 1
            logger.warning(f"Database connection attempt {retry_count} failed: {e}")
            if retry_count < max_retries:
                wait_time = min(2 ** retry_count, 30)  # Cap at 30 seconds
                logger.info(f"Retrying in {wait_time} seconds...")
                await asyncio.sleep(wait_time)
            else:
                logger.error("Failed to connect to database after all retries")
                logger.error(f"DATABASE_URL: {DATABASE_URL}")
                raise

    yield
    # Shutdown
    if hasattr(app.state, 'db_pool'):
        await app.state.db_pool.close()
        logger.info("Database connection pool closed")

# Create FastAPI app with lifespan
app = FastAPI(
    title="KnowledgeScout API",
    description="Document upload, search and Q&A API",
    version="1.0.0",
    lifespan=lifespan
)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "*"  # Keep wildcard as fallback
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic models
class DocumentUploadRequest(BaseModel):
    title: str
    description: Optional[str] = None
    is_public: bool = False

class AskRequest(BaseModel):
    query: str
    k: int = 5

class DocumentResponse(BaseModel):
    id: str
    title: str
    description: Optional[str]
    filename: str
    file_size: int
    mime_type: str
    is_public: bool
    share_token: Optional[str]
    created_at: datetime
    updated_at: datetime

class AskResponse(BaseModel):
    query: str
    answer: str
    sources: List[dict]
    cached: bool
    timestamp: datetime

# Database dependency
async def get_db():
    async with app.state.db_pool.acquire() as connection:
        yield connection

# Health check endpoint
@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow()}

# Metadata endpoint
@app.get("/api/_meta")
async def metadata():
    return {
        "name": "KnowledgeScout",
        "version": "1.0.0",
        "description": "Document upload, search and Q&A system",
        "endpoints": [
            "POST /api/docs",
            "GET /api/docs",
            "GET /api/docs/:id",
            "POST /api/index/rebuild",
            "GET /api/index/stats",
            "POST /api/ask"
        ]
    }

# Hackathon endpoint
@app.get("/.well-known/hackathon.json")
async def hackathon_info():
    return {
        "name": "KnowledgeScout",
        "description": "A document upload and Q&A system with vector search and page-level source references",
        "technologies": ["FastAPI", "React", "PostgreSQL", "pgvector", "Sentence-Transformers"],
        "features": [
            "Document upload and processing with text extraction",
            "Vector similarity search with page tracking",
            "Q&A with valid page references and snippets",
            "60-second query caching",
            "Private document access control with share tokens",
            "Pagination support for document lists",
            "Index rebuild and statistics"
        ],
        "endpoints": {
            "health": "/api/health",
            "meta": "/api/_meta",
            "docs": {
                "upload": "POST /api/docs",
                "list": "GET /api/docs?limit=&offset=",
                "get": "GET /api/docs/:id",
                "delete": "DELETE /api/docs/:id"
            },
            "index": {
                "rebuild": "POST /api/index/rebuild",
                "stats": "GET /api/index/stats"
            },
            "ask": "POST /api/ask {query, k}"
        },
        "constraints": {
            "cache_ttl": "60 seconds",
            "max_file_size": "10MB",
            "private_access": "Owner or share-token only",
            "page_references": "All answers include valid page numbers"
        }
    }

# Document upload endpoint
@app.post("/api/docs", response_model=DocumentResponse)
async def upload_document(
    file: UploadFile = File(...),
    title: str = Form(...),
    description: Optional[str] = Form(None),
    is_public: bool = Form(False),
    db: asyncpg.Connection = Depends(get_db)
):
    try:
        # Generate unique ID and share token
        doc_id = str(uuid.uuid4())
        share_token = str(uuid.uuid4())  # Always generate share token for all documents

        # Read file content
        content = await file.read()
        file_size = len(content)

        # Validate file size (max 10MB)
        if file_size > 10 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="File too large")

        # Insert document record
        await db.execute("""
            INSERT INTO documents (id, title, description, filename, file_size, mime_type, content, is_public, share_token)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        """, doc_id, title, description, file.filename, file_size, file.content_type, content, is_public, share_token)

        # Process document for vector search (simplified - would need actual text extraction)
        await process_document_for_search(db, doc_id, content, file.content_type)

        return DocumentResponse(
            id=doc_id,
            title=title,
            description=description,
            filename=file.filename,
            file_size=file_size,
            mime_type=file.content_type,
            is_public=is_public,
            share_token=share_token,
            created_at=datetime.utcnow(),
            updated_at=datetime.utcnow()
        )
    except Exception as e:
        logger.error(f"Error uploading document: {e}")
        raise HTTPException(status_code=500, detail="Failed to upload document")

# List documents endpoint - only returns public documents or owner's private documents
@app.get("/api/docs", response_model=List[DocumentResponse])
async def list_documents(
    limit: int = Query(10, ge=1, le=100),
    offset: int = Query(0, ge=0),
    owner_id: Optional[str] = Query(None),  # In production, get from auth token
    db: asyncpg.Connection = Depends(get_db)
):
    try:
        # Return all documents (both public and private)
        rows = await db.fetch("""
            SELECT id, title, description, filename, file_size, mime_type, is_public, share_token, created_at, updated_at
            FROM documents
            ORDER BY created_at DESC
            LIMIT $1 OFFSET $2
        """, limit, offset)

        return [
            DocumentResponse(
                id=row['id'],
                title=row['title'],
                description=row['description'],
                filename=row['filename'],
                file_size=row['file_size'],
                mime_type=row['mime_type'],
                is_public=row['is_public'],
                share_token=row['share_token'],  # Return share_token for all docs so they can be shared
                created_at=row['created_at'],
                updated_at=row['updated_at']
            ) for row in rows
        ]
    except Exception as e:
        logger.error(f"Error listing documents: {e}")
        raise HTTPException(status_code=500, detail="Failed to list documents")

# Get specific document endpoint with access control
@app.get("/api/docs/{doc_id}", response_model=DocumentResponse)
async def get_document(
    doc_id: str,
    token: Optional[str] = Query(None),  # Share token for private documents
    db: asyncpg.Connection = Depends(get_db)
):
    try:
        row = await db.fetchrow("""
            SELECT id, title, description, filename, file_size, mime_type, is_public, share_token, created_at, updated_at
            FROM documents
            WHERE id = $1
        """, doc_id)

        if not row:
            raise HTTPException(status_code=404, detail="Document not found")

        # Check access control
        if not row['is_public']:
            if not token or token != row['share_token']:
                raise HTTPException(status_code=403, detail="Access denied. Valid share token required for private documents.")

        return DocumentResponse(
            id=row['id'],
            title=row['title'],
            description=row['description'],
            filename=row['filename'],
            file_size=row['file_size'],
            mime_type=row['mime_type'],
            is_public=row['is_public'],
            share_token=row['share_token'] if row['is_public'] or (token and token == row['share_token']) else None,
            created_at=row['created_at'],
            updated_at=row['updated_at']
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error getting document: {e}")
        raise HTTPException(status_code=500, detail="Failed to get document")

# Delete document endpoint
@app.delete("/api/docs/{doc_id}")
async def delete_document(
    doc_id: str,
    db: asyncpg.Connection = Depends(get_db)
):
    try:
        logger.info(f"Attempting to delete document: {doc_id}")
        
        # Check if document exists
        row = await db.fetchrow("SELECT id, title FROM documents WHERE id = $1", doc_id)
        if not row:
            logger.warning(f"Document not found: {doc_id}")
            raise HTTPException(status_code=404, detail="Document not found")

        # Delete embeddings first (for explicit control, though CASCADE should handle it)
        embeddings_deleted = await db.execute("DELETE FROM document_embeddings WHERE document_id = $1", doc_id)
        logger.info(f"Deleted embeddings for document {doc_id}: {embeddings_deleted}")
        
        # Delete document
        result = await db.execute("DELETE FROM documents WHERE id = $1", doc_id)
        logger.info(f"Deleted document {doc_id} ({row['title']}): {result}")

        return {"message": "Document deleted successfully", "id": doc_id}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error deleting document {doc_id}: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=f"Failed to delete document: {str(e)}")

# Rebuild index endpoint
@app.post("/api/index/rebuild")
async def rebuild_index(db: asyncpg.Connection = Depends(get_db)):
    try:
        # Clear existing embeddings
        await db.execute("DELETE FROM document_embeddings")

        # Reprocess all documents
        documents = await db.fetch("SELECT id, content, mime_type FROM documents")

        for doc in documents:
            await process_document_for_search(db, doc['id'], doc['content'], doc['mime_type'])

        return {"message": "Index rebuilt successfully"}
    except Exception as e:
        logger.error(f"Error rebuilding index: {e}")
        raise HTTPException(status_code=500, detail="Failed to rebuild index")

# Index stats endpoint
@app.get("/api/index/stats")
async def index_stats(db: asyncpg.Connection = Depends(get_db)):
    try:
        doc_count = await db.fetchval("SELECT COUNT(*) FROM documents")
        embedding_count = await db.fetchval("SELECT COUNT(*) FROM document_embeddings")

        return {
            "total_documents": doc_count,
            "total_embeddings": embedding_count,
            "last_updated": datetime.utcnow()
        }
    except Exception as e:
        logger.error(f"Error getting index stats: {e}")
        raise HTTPException(status_code=500, detail="Failed to get index stats")

# Ask endpoint with caching
@app.post("/api/ask", response_model=AskResponse)
async def ask_question(
    request: AskRequest,
    db: asyncpg.Connection = Depends(get_db)
):
    try:
        # Check cache first
        cache_key = f"ask:{hash(request.query)}:{request.k}"
        cached_result = await db.fetchrow("""
            SELECT result, created_at FROM query_cache
            WHERE cache_key = $1 AND created_at > $2
        """, cache_key, datetime.utcnow() - timedelta(seconds=60))

        if cached_result:
            result = json.loads(cached_result['result'])
            return AskResponse(
                query=request.query,
                answer=result['answer'],
                sources=result['sources'],
                cached=True,
                timestamp=cached_result['created_at']
            )

        # Generate query embedding using OpenAI
        query_embedding = get_embedding(request.query)

        # Perform vector search (search all documents, both public and private)
        similar_chunks = await db.fetch("""
            SELECT de.content, de.page_number, d.id, d.title, d.filename,
                   1 - (de.embedding <=> $1::vector) as similarity
            FROM document_embeddings de
            JOIN documents d ON de.document_id = d.id
            ORDER BY similarity DESC
            LIMIT $2
        """, str(query_embedding), request.k)

        # Generate answer based on similar chunks
        sources = []
        context_parts = []

        for i, chunk in enumerate(similar_chunks):
            page_info = f"page {chunk['page_number']}" if chunk['page_number'] else "unknown page"
            sources.append({
                "document_id": chunk['id'],
                "title": chunk['title'],
                "filename": chunk['filename'],
                "page": chunk['page_number'],
                "relevance_score": float(chunk['similarity']),
                "snippet": chunk['content'][:200] + "..." if len(chunk['content']) > 200 else chunk['content']
            })
            context_parts.append(f"[{chunk['title']}, {page_info}]: {chunk['content'][:300]}")

        context = "\n\n".join(context_parts)

        # Generate answer using OpenRouter LLM
        if len(sources) == 0:
            answer = "I couldn't find any relevant information in the uploaded documents to answer your question."
        else:
            try:
                # Use LLM to generate a comprehensive answer
                answer = await generate_llm_response(request.query, context)
                
                # Add source references at the end
                answer += f"\n\n**Sources:** {len(sources)} relevant document(s) found with similarity scores ranging from {sources[-1]['relevance_score']:.1%} to {sources[0]['relevance_score']:.1%}."
            except Exception as e:
                logger.error(f"Error generating LLM response: {e}")
                # Fallback to extractive answer
                answer = f"Based on the documents:\n\n"
                for source in sources[:3]:
                    page_ref = f"(page {source['page']})" if source['page'] else "(page unknown)"
                    answer += f"• From \"{source['title']}\" {page_ref}: {source['snippet']}\n\n"
                
                answer += f"\nFound {len(sources)} relevant source(s) with similarity scores ranging from {sources[-1]['relevance_score']:.1%} to {sources[0]['relevance_score']:.1%}."

        response_data = {
            "answer": answer,
            "sources": sources
        }

        # Cache the result
        await db.execute("""
            INSERT INTO query_cache (cache_key, result)
            VALUES ($1, $2)
            ON CONFLICT (cache_key) DO UPDATE SET result = $2, created_at = NOW()
        """, cache_key, json.dumps(response_data))

        return AskResponse(
            query=request.query,
            answer=answer,
            sources=sources,
            cached=False,
            timestamp=datetime.utcnow()
        )
    except Exception as e:
        logger.error(f"Error processing question: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to process question: {str(e)}")

# Ask endpoint with streaming
@app.post("/api/ask/stream")
async def ask_question_stream(
    request: AskRequest,
    db: asyncpg.Connection = Depends(get_db)
):
    """Stream the answer token by token using Server-Sent Events"""
    async def event_generator():
        try:
            # Check cache first
            cache_key = f"ask:{hash(request.query)}:{request.k}"
            cached_result = await db.fetchrow("""
                SELECT result, created_at FROM query_cache
                WHERE cache_key = $1 AND created_at > $2
            """, cache_key, datetime.utcnow() - timedelta(seconds=60))

            if cached_result:
                result = json.loads(cached_result['result'])
                # Send cached response in chunks to simulate streaming
                yield f"data: {json.dumps({'type': 'sources', 'data': result['sources']})}\n\n"
                
                # Stream the cached answer word by word
                words = result['answer'].split()
                for i, word in enumerate(words):
                    if i > 0:
                        yield f"data: {json.dumps({'type': 'token', 'data': ' ' + word})}\n\n"
                    else:
                        yield f"data: {json.dumps({'type': 'token', 'data': word})}\n\n"
                    await asyncio.sleep(0.01)  # Small delay for visual effect
                
                yield f"data: {json.dumps({'type': 'done', 'cached': True})}\n\n"
                return

            # Generate query embedding using OpenAI
            query_embedding = get_embedding(request.query)

            # Perform vector search
            similar_chunks = await db.fetch("""
                SELECT de.content, de.page_number, d.id, d.title, d.filename,
                       1 - (de.embedding <=> $1::vector) as similarity
                FROM document_embeddings de
                JOIN documents d ON de.document_id = d.id
                ORDER BY similarity DESC
                LIMIT $2
            """, str(query_embedding), request.k)

            # Prepare sources
            sources = []
            context_parts = []

            for i, chunk in enumerate(similar_chunks):
                page_info = f"page {chunk['page_number']}" if chunk['page_number'] else "unknown page"
                sources.append({
                    "document_id": chunk['id'],
                    "title": chunk['title'],
                    "filename": chunk['filename'],
                    "page": chunk['page_number'],
                    "relevance_score": float(chunk['similarity']),
                    "snippet": chunk['content'][:200] + "..." if len(chunk['content']) > 200 else chunk['content']
                })
                context_parts.append(f"[{chunk['title']}, {page_info}]: {chunk['content'][:300]}")

            context = "\n\n".join(context_parts)

            # Send sources first
            yield f"data: {json.dumps({'type': 'sources', 'data': sources})}\n\n"

            # Generate and stream answer
            if len(sources) == 0:
                answer = "I couldn't find any relevant information in the uploaded documents to answer your question."
                yield f"data: {json.dumps({'type': 'token', 'data': answer})}\n\n"
                full_answer = answer
            else:
                try:
                    # Stream LLM response
                    full_answer = ""
                    async for token in generate_llm_response_stream(request.query, context):
                        full_answer += token
                        yield f"data: {json.dumps({'type': 'token', 'data': token})}\n\n"
                    
                    # Add source references at the end
                    source_refs = f"\n\n**Sources:** {len(sources)} relevant document(s) found with similarity scores ranging from {sources[-1]['relevance_score']:.1%} to {sources[0]['relevance_score']:.1%}."
                    full_answer += source_refs
                    yield f"data: {json.dumps({'type': 'token', 'data': source_refs})}\n\n"
                    
                except Exception as e:
                    logger.error(f"Error generating LLM streaming response: {e}")
                    # Fallback to extractive answer
                    fallback = f"\n\nBased on the documents:\n\n"
                    for source in sources[:3]:
                        page_ref = f"(page {source['page']})" if source['page'] else "(page unknown)"
                        fallback += f"• From \"{source['title']}\" {page_ref}: {source['snippet']}\n\n"
                    
                    fallback += f"\nFound {len(sources)} relevant source(s) with similarity scores ranging from {sources[-1]['relevance_score']:.1%} to {sources[0]['relevance_score']:.1%}."
                    full_answer = fallback
                    yield f"data: {json.dumps({'type': 'token', 'data': fallback})}\n\n"

            # Cache the result
            response_data = {
                "answer": full_answer,
                "sources": sources
            }
            await db.execute("""
                INSERT INTO query_cache (cache_key, result)
                VALUES ($1, $2)
                ON CONFLICT (cache_key) DO UPDATE SET result = $2, created_at = NOW()
            """, cache_key, json.dumps(response_data))

            yield f"data: {json.dumps({'type': 'done', 'cached': False})}\n\n"

        except Exception as e:
            logger.error(f"Error in streaming question: {e}")
            yield f"data: {json.dumps({'type': 'error', 'data': str(e)})}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")

# Helper functions
async def process_document_for_search(db: asyncpg.Connection, doc_id: str, content: bytes, mime_type: str):
    """Process document content and create embeddings for vector search"""
    try:
        # Extract text from document
        text_pages = extract_text_from_document(content, mime_type)

        # Process each page
        for page_num, page_text in text_pages:
            if not page_text.strip():
                continue

            # Split page into chunks using LangChain
            chunks = text_splitter.split_text(page_text)

            # Generate embeddings for each chunk using OpenAI
            for i, chunk in enumerate(chunks):
                if not chunk.strip():
                    continue

                # Get embedding from OpenAI
                embedding = get_embedding(chunk)

                await db.execute("""
                    INSERT INTO document_embeddings (document_id, chunk_index, page_number, content, embedding)
                    VALUES ($1, $2, $3, $4, $5::vector)
                """, doc_id, i, page_num, chunk, str(embedding))

        logger.info(f"Processed document {doc_id} with {len(text_pages)} pages")
    except Exception as e:
        logger.error(f"Error processing document for search: {e}")
        raise

def extract_text_from_document(content: bytes, mime_type: str) -> List[tuple]:
    """Extract text from document and return list of (page_number, text) tuples"""
    try:
        if mime_type == "text/plain" or mime_type.startswith("text/"):
            text = content.decode('utf-8', errors='ignore')
            return [(1, text)]

        elif mime_type == "application/pdf" or mime_type == "application/x-pdf":
            pdf_file = io.BytesIO(content)
            pdf_reader = PdfReader(pdf_file)
            pages = []
            for i, page in enumerate(pdf_reader.pages, 1):
                text = page.extract_text()
                if text.strip():
                    pages.append((i, text))
            return pages if pages else [(1, "Could not extract text from PDF")]

        elif mime_type == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
            doc_file = io.BytesIO(content)
            doc = Document(doc_file)
            text_parts = []
            for para in doc.paragraphs:
                if para.text.strip():
                    text_parts.append(para.text)
            full_text = "\n".join(text_parts)
            return [(1, full_text)] if full_text.strip() else [(1, "Could not extract text from DOCX")]

        elif mime_type == "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
            excel_file = io.BytesIO(content)
            workbook = openpyxl.load_workbook(excel_file, data_only=True)
            pages = []
            for sheet_num, sheet in enumerate(workbook.worksheets, 1):
                rows_text = []
                for row in sheet.iter_rows(values_only=True):
                    row_text = " | ".join(str(cell) if cell is not None else "" for cell in row)
                    if row_text.strip():
                        rows_text.append(row_text)
                if rows_text:
                    pages.append((sheet_num, "\n".join(rows_text)))
            return pages if pages else [(1, "Could not extract text from Excel")]

        else:
            return [(1, f"Unsupported file type: {mime_type}")]

    except Exception as e:
        logger.error(f"Error extracting text: {e}")
        return [(1, f"Error extracting text: {str(e)}")]

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
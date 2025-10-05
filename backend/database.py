import asyncpg
import os
import logging
import asyncio

# Configure logger
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Database connection URL from environment variable or default
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:password@localhost:5432/knowledgescout")

async def create_tables(connection=None):
    """Create all necessary database tables and indexes."""
    should_close = connection is None
    pool = None

    try:
        if connection is None:
            # Create a new connection pool if one wasn't provided
            pool = await asyncpg.create_pool(DATABASE_URL, min_size=1, max_size=10)
            connection = await pool.acquire()

        # Enable the pgvector extension required for vector operations
        await connection.execute("CREATE EXTENSION IF NOT EXISTS vector")

        # Create the main documents table
        await connection.execute("""
            CREATE TABLE IF NOT EXISTS documents (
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
            )
        """)

        # Create the table for storing text chunks and their vector embeddings
        await connection.execute("""
            CREATE TABLE IF NOT EXISTS document_embeddings (
                id SERIAL PRIMARY KEY,
                document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
                chunk_index INTEGER NOT NULL,
                page_number INTEGER,
                content TEXT NOT NULL,
                embedding vector(1536) NOT NULL,
                created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
                UNIQUE(document_id, chunk_index)
            )
        """)

        # Create a table for caching query results
        await connection.execute("""
            CREATE TABLE IF NOT EXISTS query_cache (
                id SERIAL PRIMARY KEY,
                cache_key TEXT NOT NULL UNIQUE,
                result JSONB NOT NULL,
                created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
            )
        """)

        # --- Create Indexes for Performance ---

        # Create an index on the cache key for faster lookups
        await connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_query_cache_key
            ON query_cache(cache_key)
        """)

        # Create an IVFFlat index for efficient vector similarity search using cosine distance
        await connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_document_embeddings_vector
            ON document_embeddings USING ivfflat (embedding vector_cosine_ops)
            WITH (lists = 100)
        """)

        # Create an index on the documents table for sorting by creation date
        await connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_documents_created_at
            ON documents(created_at DESC)
        """)

        # Create an index for quickly filtering public documents
        await connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_documents_public
            ON documents(is_public)
        """)

        logger.info("✅ Database tables and indexes created successfully.")

    except Exception as e:
        logger.error(f"❌ Error creating database tables: {e}")
        raise # Re-raise the exception after logging
    finally:
        # Clean up the connection and pool if they were created in this function
        if should_close and pool:
            await pool.release(connection)
            await pool.close()

async def init_db(connection=None):
    """Initialize the database with tables and seed with sample data if empty."""
    should_close = connection is None
    pool = None

    try:
        if connection is None:
            pool = await asyncpg.create_pool(DATABASE_URL, min_size=1, max_size=10)
            connection = await pool.acquire()
        
        # Ensure tables and indexes exist
        await create_tables(connection)

        # Check if the database already has documents
        doc_count = await connection.fetchval("SELECT COUNT(*) FROM documents")

        if doc_count == 0:
            logger.info("🌱 No documents found. Inserting sample data...")

            # Sample document 1 (Public)
            await connection.execute("""
                INSERT INTO documents (id, title, description, filename, file_size, mime_type, content, is_public)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            """,
            "sample-doc-1",
            "FastAPI Documentation",
            "Official FastAPI documentation sample",
            "fastapi-docs.txt",
            1024,
            "text/plain",
            b"FastAPI is a modern, fast web framework for building APIs with Python 3.7+ based on standard Python type hints.",
            True
            )

            # Sample document 2 (Private, with share token)
            await connection.execute("""
                INSERT INTO documents (id, title, description, filename, file_size, mime_type, content, is_public, share_token)
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            """,
            "sample-doc-2",
            "Machine Learning Basics",
            "Introduction to machine learning concepts",
            "ml-basics.txt",
            2048,
            "text/plain",
            b"Machine learning is a subset of artificial intelligence that enables computers to learn and make decisions without being explicitly programmed.",
            False,
            "sample-share-token-123"
            )

            # Create and insert placeholder embeddings for the sample documents
            for doc_id in ["sample-doc-1", "sample-doc-2"]:
                doc = await connection.fetchrow("SELECT content FROM documents WHERE id = $1", doc_id)
                text_content = doc['content'].decode('utf-8')
                chunks = [text_content]  # Using a single chunk for simplicity

                for i, chunk in enumerate(chunks):
                    # Use proper embedding dimension (1536 for OpenAI text-embedding-3-small)
                    embedding = [0.1] * 1536  # Placeholder embedding with correct dimension
                    await connection.execute("""
                        INSERT INTO document_embeddings (document_id, chunk_index, page_number, content, embedding)
                        VALUES ($1, $2, $3, $4, $5::vector)
                    """, doc_id, i, 1, chunk, str(embedding))
            
            logger.info("✅ Sample data inserted successfully.")
        else:
            logger.info("Database already contains data. Skipping sample data insertion.")

    except Exception as e:
        logger.error(f"❌ Error initializing the database: {e}")
        raise
    finally:
        if should_close and pool:
            await pool.release(connection)
            await pool.close()

# This block allows the script to be run directly to set up the database
if __name__ == "__main__":
    logger.info("Running database initialization script...")
    asyncio.run(init_db())
    logger.info("Database initialization complete.")
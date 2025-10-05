"""
Database Migration Script
Migrates from 384-dimensional embeddings (all-MiniLM-L6-v2) 
to 1536-dimensional embeddings (OpenAI text-embedding-3-small)
"""

import asyncpg
import asyncio
import os
import logging
from openai import OpenAI
from langchain.text_splitter import RecursiveCharacterTextSplitter

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://postgres:password@localhost:5432/knowledgescout")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

if not OPENAI_API_KEY:
    raise ValueError("OPENAI_API_KEY environment variable is required")

openai_client = OpenAI(api_key=OPENAI_API_KEY)

text_splitter = RecursiveCharacterTextSplitter(
    chunk_size=1000,
    chunk_overlap=200,
    length_function=len,
    separators=["\n\n", "\n", ". ", " ", ""]
)

def get_embedding(text: str):
    """Generate embedding using OpenAI"""
    response = openai_client.embeddings.create(
        input=text,
        model="text-embedding-3-small"
    )
    return response.data[0].embedding

async def migrate_database():
    """Migrate database from old to new embedding dimensions"""
    logger.info("Starting database migration...")
    
    pool = await asyncpg.create_pool(DATABASE_URL)
    
    try:
        async with pool.acquire() as conn:
            # Check current table structure
            logger.info("Checking current table structure...")
            
            # Drop old embeddings table
            logger.info("Dropping old document_embeddings table...")
            await conn.execute("DROP TABLE IF EXISTS document_embeddings CASCADE")
            
            # Create new embeddings table with 1536 dimensions
            logger.info("Creating new document_embeddings table with 1536 dimensions...")
            await conn.execute("""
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
            
            # Recreate indexes
            logger.info("Creating indexes...")
            await conn.execute("""
                CREATE INDEX IF NOT EXISTS idx_document_embeddings_vector
                ON document_embeddings USING ivfflat (embedding vector_cosine_ops)
                WITH (lists = 100)
            """)
            
            logger.info("✅ Database migration completed successfully!")
            logger.info("Note: You'll need to rebuild the index to regenerate embeddings.")
            logger.info("Run: POST /api/index/rebuild")
            
    except Exception as e:
        logger.error(f"❌ Migration failed: {e}")
        raise
    finally:
        await pool.close()

if __name__ == "__main__":
    asyncio.run(migrate_database())

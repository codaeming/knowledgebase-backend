-- Run this in your Supabase SQL Editor

-- 1. Enable pgvector extension
create extension if not exists vector;

-- 2. Documents table
create table if not exists documents (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  content     text not null,
  created_at  timestamptz default now()
);

-- 3. Chunks table (384 dimensions for all-MiniLM-L6-v2)
create table if not exists chunks (
  id          uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade,
  chunk_text  text not null,
  embedding   vector(384),
  metadata    jsonb default '{}',
  created_at  timestamptz default now()
);

-- 4. Vector search index
create index if not exists chunks_embedding_idx
  on chunks using ivfflat (embedding vector_cosine_ops)
  with (lists = 100);

-- 5. Search function used by the backend
create or replace function match_chunks(
  query_embedding vector(384),
  match_threshold float default 0.3,
  match_count     int   default 5
)
returns table (
  id          uuid,
  document_id uuid,
  chunk_text  text,
  metadata    jsonb,
  similarity  float,
  doc_title   text
)
language sql stable
as $$
  select
    c.id,
    c.document_id,
    c.chunk_text,
    c.metadata,
    1 - (c.embedding <=> query_embedding) as similarity,
    d.title as doc_title
  from chunks c
  join documents d on d.id = c.document_id
  where 1 - (c.embedding <=> query_embedding) > match_threshold
  order by c.embedding <=> query_embedding
  limit match_count;
$$;

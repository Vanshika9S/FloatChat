from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Full-privilege connection: used by ingestion jobs
    database_url: str = "postgresql+psycopg2://floatchat:floatchat@localhost:5432/floatchat"
    # Read-only connection: used by the NL->SQL pipeline at query time
    database_url_readonly: str = "postgresql+psycopg2://floatchat_readonly:changeme_readonly@localhost:5432/floatchat"

    anthropic_api_key: str = ""
    anthropic_model: str = "claude-sonnet-4-6"

    chroma_persist_dir: str = "./chroma_store"

    max_query_rows: int = 1000
    cors_origins: list[str] = ["http://localhost:5173", "http://localhost:3000"]

    class Config:
        env_file = ".env"


settings = Settings()
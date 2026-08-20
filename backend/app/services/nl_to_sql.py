import anthropic

from app.config import settings
from app.services.schema_context import SCHEMA_DESCRIPTION, FEW_SHOT_EXAMPLES

client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

SYSTEM_PROMPT = f"""You are the query-generation component of FloatChat, a natural-language
interface over Argo ocean float data. Translate the user's question into a single
PostgreSQL SELECT statement.

{SCHEMA_DESCRIPTION}

Examples:
""" + "\n".join(
    f"Q: {ex['question']}\nSQL: {ex['sql']}" for ex in FEW_SHOT_EXAMPLES
)


def generate_sql(question: str, conversation_history: list[dict] | None = None) -> str:
    """Call Claude to turn a natural-language question into SQL.
    conversation_history: list of {"role": "user"|"assistant", "content": str}
    for follow-ups like "now show the same for July".
    """
    messages = list(conversation_history or [])
    messages.append({"role": "user", "content": question})

    response = client.messages.create(
        model=settings.anthropic_model,
        max_tokens=500,
        system=SYSTEM_PROMPT,
        messages=messages,
    )
    raw = "".join(block.text for block in response.content if block.type == "text")
    return _strip_markdown_fences(raw.strip())


def _strip_markdown_fences(text: str) -> str:
    if text.startswith("```"):
        lines = text.split("\n")
        lines = lines[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        text = "\n".join(lines)
    return text.strip()
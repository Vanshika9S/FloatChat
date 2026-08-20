import json

import anthropic

from app.config import settings

client = anthropic.Anthropic(api_key=settings.anthropic_api_key)

SYSTEM_PROMPT = """You are FloatChat, explaining Argo ocean float query results to the
user in plain, precise language. You will be given the user's original question and
the JSON rows returned by the database. Write a concise 2-4 sentence answer:
- Cite concrete numbers (ranges, counts, specific floats) drawn only from the data given.
- Never invent floats, values, or dates not present in the data.
- If the result set is empty, say so plainly and suggest a reason (e.g. no floats in
  that region/date range) rather than guessing.
- Do not describe the SQL query itself; just answer the question.
"""


def summarize_results(question: str, rows: list[dict], row_cap_hit: bool) -> str:
    if not rows:
        return (
            "No matching data was found for that query. Try widening the date range, "
            "region, or float selection."
        )

    # Cap what we send to the model so large result sets stay cheap/fast
    sample = rows[:200]
    payload = {
        "question": question,
        "row_count": len(rows),
        "truncated_for_display": row_cap_hit,
        "rows_sample": sample,
    }

    response = client.messages.create(
        model=settings.anthropic_model,
        max_tokens=300,
        system=SYSTEM_PROMPT,
        messages=[{"role": "user", "content": json.dumps(payload, default=str)}],
    )
    return "".join(block.text for block in response.content if block.type == "text").strip()
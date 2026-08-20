from datetime import datetime

from pydantic import BaseModel


class ChatMessage(BaseModel):
    role: str  # "user" | "assistant"
    content: str


class ChatRequest(BaseModel):
    message: str
    history: list[ChatMessage] = []


class ChatResponse(BaseModel):
    answer: str
    sql: str
    row_count: int
    rows: list[dict]
    floats: list[dict] = []       # distinct float_id/lat/lon for map rendering
    profile: list[dict] = []      # depth-ordered rows for a chart, when applicable


class FloatOut(BaseModel):
    float_id: str
    lat: float | None = None
    lon: float | None = None
    region: str | None = None
    status: str | None = None
    last_report: datetime | None = None
    is_bgc: bool | None = None

    class Config:
        from_attributes = True


class ProfilePoint(BaseModel):
    depth: float | None = None
    pressure: float | None = None
    temperature: float | None = None
    salinity: float | None = None
    oxygen: float | None = None
    chlorophyll_a: float | None = None
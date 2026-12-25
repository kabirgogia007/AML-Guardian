"""Optional Gemini integration for the local dashboard."""

import os
import re
from typing import Annotated, Literal

import httpx
from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, model_validator

router = APIRouter()
Score = Annotated[int, Field(strict=True, ge=0, le=100)]
Index = Annotated[int, Field(strict=True, ge=0)]


class Graph(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scores: list[Score] = Field(min_length=1, max_length=100)
    edges: list[tuple[Index, Index]] = Field(min_length=1, max_length=500)

    @model_validator(mode="after")
    def validate_endpoints(self):
        if any(i >= len(self.scores) for edge in self.edges for i in edge):
            raise ValueError("Unknown graph endpoint")
        return self


class Analysis(BaseModel):
    summary: str = Field(min_length=1)
    topologyDetected: list[str]
    riskAssessment: Literal["Low", "Medium", "High", "Critical"]
    reasoning: str


@router.post("/api/analyze")
async def analyze(graph: Graph, request: Request) -> Analysis:
    # A local demo only. Restrict browser requests even when forwarded by Vite.
    origin = request.headers.get("origin")
    if origin and origin not in {
        f"http://{host}:{port}"
        for host in ("127.0.0.1", "localhost")
        for port in (5173, 4173, 8000)
    }:
        raise HTTPException(403, "Unexpected origin")
    key = os.getenv("GEMINI_API_KEY", "").strip()
    model = os.getenv("GEMINI_MODEL", "gemini-3.1-flash-lite").strip()
    if not key:
        raise HTTPException(503, "Gemini is not configured")
    if not re.fullmatch(r"[a-zA-Z0-9._-]{1,100}", model):
        raise HTTPException(502, "Invalid model configuration")

    prompt = (
        "Describe possible fan-out, layering and fan-in in this synthetic graph. "
        "Each directed edge is [source index, target index] into the array of "
        "0-100 suspicion scores. Summarize in two short sentences. Distinguish "
        "observations from hypotheses. Do not infer guilt or invent amounts.\n"
        + graph.model_dump_json()
    )
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    try:
        async with httpx.AsyncClient(timeout=25) as client:
            response = await client.post(
                url,
                headers={"x-goog-api-key": key},
                json={
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "responseMimeType": "application/json",
                        "responseJsonSchema": Analysis.model_json_schema(),
                    },
                },
            )
            response.raise_for_status()
            parts = response.json()["candidates"][0]["content"]["parts"]
            answer = "".join(p.get("text", "") for p in parts if not p.get("thought"))
            return Analysis.model_validate_json(answer)
    except httpx.TimeoutException:
        raise HTTPException(504, "Gemini timed out") from None
    except (httpx.HTTPError, ValueError, KeyError, IndexError, TypeError, AttributeError):
        # Do not forward provider errors, raw output or request credentials.
        raise HTTPException(502, "Gemini analysis unavailable") from None

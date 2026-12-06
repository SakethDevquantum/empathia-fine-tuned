"""FastAPI inference service for the Empathia fine-tuned TinyLlama LoRA model."""

from __future__ import annotations

import asyncio
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal

import torch
import uvicorn
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from empathia_model import (
    DEFAULT_MODEL_DIR,
    DEFAULT_ZIP_PATH,
    extract_model_archive,
    generate_reply,
    load_empathia_model,
)


class ChatTurn(BaseModel):
    """Single message turn from conversation memory."""

    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1)


class GenerateRequest(BaseModel):
    """Inference payload sent by the Node.js chatbot backend."""

    message: str = Field(..., min_length=1, max_length=4000)
    history: list[ChatTurn] = Field(default_factory=list)
    max_new_tokens: int = Field(default=240, ge=1, le=512)
    do_sample: bool = True
    temperature: float = Field(default=0.5, ge=0.05, le=2.0)
    top_p: float = Field(default=0.9, ge=0.1, le=1.0)
    repetition_penalty: float = Field(default=1.08, ge=1.0, le=2.0)
    seed: int | None = None


class GenerateResponse(BaseModel):
    """Generated assistant reply and token accounting."""

    reply: str
    prompt_tokens: int
    completion_tokens: int
    history_turns_used: int


class ModelRuntime:
    """Holds the preloaded model, tokenizer, and single-writer inference lock."""

    def __init__(self) -> None:
        self.model = None
        self.tokenizer = None
        self.device: str = "cpu"
        self.dtype: str = "unknown"
        self.lock = asyncio.Lock()


runtime = ModelRuntime()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Extract (if needed) and load the fine-tuned model once at startup."""
    zip_path = Path(os.getenv("EMPATHIA_ZIP_PATH", str(DEFAULT_ZIP_PATH)))
    model_dir = Path(os.getenv("EMPATHIA_MODEL_DIR", str(DEFAULT_MODEL_DIR)))

    extracted_dir = extract_model_archive(zip_path, model_dir)
    model, tokenizer, device = load_empathia_model(extracted_dir)
    runtime.model = model
    runtime.tokenizer = tokenizer
    runtime.device = device
    runtime.dtype = str(next(model.parameters()).dtype)
    try:
        yield
    finally:
        runtime.model = None
        runtime.tokenizer = None
        if torch.cuda.is_available():
            torch.cuda.empty_cache()


app = FastAPI(title="Empathia Inference Service", version="1.0.0", lifespan=lifespan)


@app.get("/health")
def health_check() -> dict[str, object]:
    """Report model readiness and device metadata."""
    return {
        "status": "ok" if runtime.model is not None else "loading",
        "model_loaded": runtime.model is not None,
        "device": runtime.device,
        "dtype": runtime.dtype,
    }


@app.post("/generate", response_model=GenerateResponse)
async def generate(request: GenerateRequest) -> GenerateResponse:
    """Generate a context-aware empathetic reply from conversation history + prompt."""
    if runtime.model is None or runtime.tokenizer is None:
        raise HTTPException(status_code=503, detail="Model is not loaded yet.")

    history_dicts = [
        {"role": turn.role, "content": turn.content} for turn in request.history
    ]

    async with runtime.lock:
        reply, metadata = await asyncio.to_thread(
            generate_reply,
            runtime.model,
            runtime.tokenizer,
            request.message,
            runtime.device,
            history=history_dicts,
            max_new_tokens=request.max_new_tokens,
            do_sample=request.do_sample,
            temperature=request.temperature,
            top_p=request.top_p,
            repetition_penalty=request.repetition_penalty,
            trim_turn=None,
            seed=request.seed,
        )

    if not reply:
        reply = "I'm here with you. Could you tell me a little more about what's on your mind?"

    return GenerateResponse(
        reply=reply,
        prompt_tokens=metadata["prompt_tokens"],
        completion_tokens=metadata["completion_tokens"],
        history_turns_used=metadata["history_turns_used"],
    )


if __name__ == "__main__":
    host = os.getenv("INFERENCE_HOST", "127.0.0.1")
    port = int(os.getenv("INFERENCE_PORT", "8000"))
    uvicorn.run(app, host=host, port=port, log_level="info")

"""Shared extraction, offline model loading, and multi-turn generation helpers for Empathia."""

from __future__ import annotations

import json
import re
import zipfile
from collections.abc import Sequence
from pathlib import Path

import torch
from peft import PeftModel
from safetensors.torch import load_file
from transformers import (
    AutoConfig,
    AutoTokenizer,
    LlamaForCausalLM,
    StoppingCriteria,
    StoppingCriteriaList,
)

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_ZIP_PATH = BASE_DIR / "empathia_fine_tuned.zip"
DEFAULT_MODEL_DIR = BASE_DIR / "empathia_fine_tuned"
DEFAULT_MAX_INPUT_TOKENS = 1536
DEFAULT_SYSTEM_PROMPT = (
    "You are Empathia, a warm, compassionate, and intelligent AI companion. "
    "You listen deeply, remember details shared earlier in the conversation, "
    "provide thoughtful and natural multi-sentence support, and respond helpfully "
    "to general questions as well."
)


class UserTurnStoppingCriteria(StoppingCriteria):
    """Stop generation if a legacy-formatted model begins simulating a follow-up turn."""

    def __init__(
        self, tokenizer, prompt_length: int, *, stop_on_newline: bool = True
    ) -> None:
        self.tokenizer = tokenizer
        self.prompt_length = prompt_length
        self.stop_on_newline = stop_on_newline

    def __call__(
        self, input_ids: torch.LongTensor, scores: torch.FloatTensor, **kwargs
    ) -> bool:
        generated_ids = input_ids[0, self.prompt_length :]
        if generated_ids.numel() < 4:
            return False
        text = self.tokenizer.decode(generated_ids, skip_special_tokens=True)
        stripped = text.lstrip()
        if self.stop_on_newline and "\n" in stripped:
            return True
        return (
            "\nUser:" in text
            or " User:" in text
            or "\nAssistant:" in text
            or " Assistant:" in text
            or stripped.startswith("User:")
        )


def find_tokenizer_dir(model_dir: Path) -> Path | None:
    """Locate the directory containing tokenizer files (root or latest checkpoint)."""
    tokenizer_markers = ("tokenizer.json", "tokenizer_config.json")
    if any((model_dir / marker).is_file() for marker in tokenizer_markers):
        return model_dir

    checkpoints = []
    for entry in model_dir.iterdir():
        if entry.is_dir():
            match = re.fullmatch(r"checkpoint-(\d+)", entry.name)
            if match and any((entry / marker).is_file() for marker in tokenizer_markers):
                checkpoints.append((int(match.group(1)), entry))

    if not checkpoints:
        return None
    checkpoints.sort(key=lambda item: item[0], reverse=True)
    return checkpoints[0][1]


def is_model_extracted(model_dir: Path) -> bool:
    """Return True when the extracted directory contains a valid merged or LoRA model + tokenizer."""
    if not model_dir.is_dir():
        return False
    if not ((model_dir / "config.json").is_file() and (model_dir / "model.safetensors").is_file()):
        return False
    has_adapter_cfg = (model_dir / "adapter_config.json").is_file()
    if has_adapter_cfg and not (model_dir / "adapter_model.safetensors").is_file():
        return False
    return find_tokenizer_dir(model_dir) is not None


def extract_model_archive(zip_path: Path, model_dir: Path, force: bool = False) -> Path:
    """Extract the Colab model zip archive safely into ``model_dir``."""
    if is_model_extracted(model_dir) and not force:
        print(f"Model already extracted at: {model_dir}")
        return model_dir

    if not zip_path.is_file():
        raise FileNotFoundError(f"Zip archive not found: {zip_path}")

    print(f"Extracting {zip_path.name} -> {model_dir} ...")
    model_dir.mkdir(parents=True, exist_ok=True)
    target_root = model_dir.resolve()

    with zipfile.ZipFile(zip_path, "r") as archive:
        for member in archive.infolist():
            member_path = (target_root / member.filename).resolve()
            if member_path != target_root and target_root not in member_path.parents:
                raise ValueError(f"Unsafe path in zip archive: {member.filename}")
        archive.extractall(model_dir)

    if not is_model_extracted(model_dir):
        raise RuntimeError(
            f"Extraction finished, but expected model/tokenizer files are missing in {model_dir}"
        )
    print("Extraction complete.")
    return model_dir


def select_device_and_dtype() -> tuple[str, torch.dtype]:
    """Choose the best available local device and tensor dtype."""
    if torch.cuda.is_available():
        dtype = torch.bfloat16 if torch.cuda.is_bf16_supported() else torch.float16
        return "cuda", dtype
    return "cpu", torch.float32


def _read_format_metadata(model_dir: Path) -> dict[str, str]:
    format_file = model_dir / "empathia_format.json"
    if format_file.is_file():
        try:
            data = json.loads(format_file.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                return data
        except (OSError, json.JSONDecodeError):
            pass
    return {"chat_format": "legacy_raw", "system_prompt": DEFAULT_SYSTEM_PROMPT}


def load_empathia_model(
    model_dir: Path,
) -> tuple[PeftModel | LlamaForCausalLM, AutoTokenizer, str]:
    """Load either a standalone merged model or local base + LoRA adapter offline."""
    tokenizer_dir = find_tokenizer_dir(model_dir)
    if tokenizer_dir is None:
        raise FileNotFoundError(f"Could not find tokenizer files in {model_dir}")

    device, dtype = select_device_and_dtype()
    print(f"Loading tokenizer from: {tokenizer_dir}")
    tokenizer = AutoTokenizer.from_pretrained(str(tokenizer_dir))
    if tokenizer.pad_token_id is None:
        tokenizer.pad_token_id = tokenizer.eos_token_id

    format_meta = _read_format_metadata(model_dir)
    has_adapter = (model_dir / "adapter_config.json").is_file()

    if has_adapter:
        # Legacy Colab export mixes base model.safetensors with adapter_config.json.
        print(f"Loading base weights and LoRA adapter on {device} ({dtype})...")
        config = AutoConfig.from_pretrained(str(model_dir))
        config.use_cache = True
        state_dict = load_file(str(model_dir / "model.safetensors"))

        base_model = LlamaForCausalLM.from_pretrained(
            None,
            config=config,
            state_dict=state_dict,
            dtype=dtype,
        ).to(device)
        loaded_model: PeftModel | LlamaForCausalLM = PeftModel.from_pretrained(
            base_model, str(model_dir)
        )
    else:
        print(f"Loading merged Empathia model on {device} ({dtype})...")
        loaded_model = LlamaForCausalLM.from_pretrained(
            str(model_dir),
            dtype=dtype,
        ).to(device)
        loaded_model.config.use_cache = True

    loaded_model.eval()
    if loaded_model.generation_config is not None:
        loaded_model.generation_config.max_length = None

    loaded_model._empathia_format = format_meta  # type: ignore[attr-defined]
    return loaded_model, tokenizer, device


def format_prompt(user_message: str) -> str:
    """Format a single turn for legacy User/Assistant models."""
    return f"User: {user_message.strip()}\nAssistant:"


def _format_history_turn(role: str, content: str) -> str:
    label = "Assistant" if role == "assistant" else "User"
    return f"{label}: {content.strip()}"


def build_conversation_prompt(
    user_message: str,
    tokenizer: AutoTokenizer | None = None,
    history: Sequence[dict[str, str]] | None = None,
    *,
    max_input_tokens: int = DEFAULT_MAX_INPUT_TOKENS,
    chat_format: str = "legacy_raw",
    system_prompt: str = DEFAULT_SYSTEM_PROMPT,
) -> tuple[str, int]:
    """Build a token-budgeted prompt in either TinyLlama chat format or legacy raw format."""
    cleaned_history = [
        {
            "role": "assistant" if item.get("role") in {"assistant", "model"} else "user",
            "content": item.get("content", "").strip(),
        }
        for item in (history or [])
        if item.get("content", "").strip()
    ]

    if chat_format == "tinyllama_chat" and tokenizer is not None:
        selected_reversed: list[dict[str, str]] = []
        current_turn = {"role": "user", "content": user_message.strip()}
        sys_turn = {"role": "system", "content": system_prompt}

        for turn in reversed(cleaned_history):
            candidate = [sys_turn, *reversed(selected_reversed), turn, current_turn]
            rendered = tokenizer.apply_chat_template(
                candidate, tokenize=False, add_generation_prompt=True
            )
            token_count = len(tokenizer(rendered, add_special_tokens=False)["input_ids"])
            if token_count > max_input_tokens:
                break
            selected_reversed.append(turn)

        ordered = [sys_turn, *reversed(selected_reversed), current_turn]
        prompt_text = tokenizer.apply_chat_template(
            ordered, tokenize=False, add_generation_prompt=True
        )
        return prompt_text, len(selected_reversed)

    current_prompt = format_prompt(user_message)
    if not cleaned_history:
        return current_prompt, 0

    selected_legacy: list[str] = []
    for turn in reversed(cleaned_history):
        turn_text = _format_history_turn(turn["role"], turn["content"])
        candidate_turns = [*reversed(selected_legacy), turn_text]
        candidate_prompt = "\n".join([*candidate_turns, current_prompt])
        if tokenizer is not None:
            token_count = len(tokenizer(candidate_prompt, add_special_tokens=True)["input_ids"])
            if token_count > max_input_tokens:
                break
        selected_legacy.append(turn_text)

    if not selected_legacy:
        return current_prompt, 0

    ordered_turns = list(reversed(selected_legacy))
    return "\n".join([*ordered_turns, current_prompt]), len(ordered_turns)


def clean_generated_reply(text: str, *, stop_at_newline: bool = True) -> str:
    """Trim simulated turn markers (and trailing newlines for legacy single-turn replies)."""
    cleaned = text.lstrip()
    if stop_at_newline and "\n" in cleaned:
        cleaned = cleaned.split("\n", 1)[0]
    for marker in ("\nUser:", " User:", "\nAssistant:", " Assistant:", "<|user|>", "<|system|>"):
        if marker in cleaned:
            cleaned = cleaned.split(marker, 1)[0]
    cleaned = cleaned.strip()
    if cleaned.startswith("User:"):
        return ""
    return cleaned


def generate_reply(
    model: PeftModel | LlamaForCausalLM,
    tokenizer: AutoTokenizer,
    user_message: str,
    device: str,
    *,
    history: Sequence[dict[str, str]] | None = None,
    max_new_tokens: int = 240,
    max_input_tokens: int = DEFAULT_MAX_INPUT_TOKENS,
    do_sample: bool = False,
    temperature: float = 0.5,
    top_p: float = 0.9,
    repetition_penalty: float = 1.08,
    trim_turn: bool | None = None,
    seed: int | None = 42,
) -> tuple[str, dict[str, int]]:
    """Generate an assistant reply and return ``(reply_text, usage_metadata)``."""
    format_meta = getattr(
        model,
        "_empathia_format",
        {"chat_format": "legacy_raw", "system_prompt": DEFAULT_SYSTEM_PROMPT},
    )
    chat_format = format_meta.get("chat_format", "legacy_raw")
    system_prompt = format_meta.get("system_prompt", DEFAULT_SYSTEM_PROMPT)
    use_legacy_trim = (chat_format != "tinyllama_chat") if trim_turn is None else trim_turn

    prompt, history_turns_used = build_conversation_prompt(
        user_message,
        tokenizer=tokenizer,
        history=history,
        max_input_tokens=max_input_tokens,
        chat_format=chat_format,
        system_prompt=system_prompt,
    )
    add_special = chat_format != "tinyllama_chat"
    inputs = tokenizer(prompt, return_tensors="pt", add_special_tokens=add_special).to(device)
    prompt_len = inputs["input_ids"].shape[1]

    if seed is not None:
        torch.manual_seed(seed)
        if device == "cuda":
            torch.cuda.manual_seed_all(seed)

    gen_kwargs: dict = {
        "max_new_tokens": max_new_tokens,
        "do_sample": do_sample,
        "repetition_penalty": repetition_penalty,
        "pad_token_id": tokenizer.eos_token_id,
        "eos_token_id": tokenizer.eos_token_id,
    }
    if use_legacy_trim:
        gen_kwargs["stopping_criteria"] = StoppingCriteriaList(
            [UserTurnStoppingCriteria(tokenizer, prompt_len, stop_on_newline=True)]
        )
    if do_sample:
        gen_kwargs["temperature"] = temperature
        gen_kwargs["top_p"] = top_p

    with torch.inference_mode():
        output_ids = model.generate(**inputs, **gen_kwargs)

    new_tokens = output_ids[0, prompt_len:]
    raw_reply = tokenizer.decode(new_tokens, skip_special_tokens=True)
    if use_legacy_trim:
        reply = clean_generated_reply(raw_reply, stop_at_newline=True)
    elif chat_format == "tinyllama_chat":
        reply = clean_generated_reply(raw_reply, stop_at_newline=False)
    else:
        reply = " ".join(raw_reply.strip().splitlines())

    metadata = {
        "prompt_tokens": int(prompt_len),
        "completion_tokens": int(new_tokens.numel()),
        "history_turns_used": int(history_turns_used),
    }
    return reply, metadata

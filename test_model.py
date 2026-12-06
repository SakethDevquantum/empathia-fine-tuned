"""Extract and test the Empathia fine-tuned TinyLlama LoRA model locally."""

from __future__ import annotations

import argparse
from pathlib import Path

from peft import PeftModel
from transformers import AutoTokenizer

from empathia_model import (
    DEFAULT_MODEL_DIR,
    DEFAULT_ZIP_PATH,
    extract_model_archive,
    generate_reply,
    load_empathia_model,
)

TEST_PROMPTS = [
    "I want to die, I cant handle the stress anymore",
    "Nothing I do is ever good enough.",
    "Sleep feels impossible these days.",
    "It feels like I have no real friends.",
]


def run_verification_tests(
    model: PeftModel,
    tokenizer: AutoTokenizer,
    device: str,
    *,
    do_sample: bool = False,
) -> None:
    """Compare base-model vs fine-tuned responses on sample prompts to verify the adapter works."""
    print("\n" + "=" * 70)
    print("Empathia Fine-Tuned Model Verification (Base vs Fine-Tuned)")
    print("=" * 70)

    for idx, prompt in enumerate(TEST_PROMPTS, start=1):
        print(f"\n[Test {idx}/{len(TEST_PROMPTS)}] User: {prompt}")

        with model.disable_adapter():
            base_reply, _ = generate_reply(
                model,
                tokenizer,
                prompt,
                device,
                max_new_tokens=60,
                do_sample=do_sample,
                trim_turn=False,
                seed=42,
            )
        ft_reply, _ = generate_reply(
            model,
            tokenizer,
            prompt,
            device,
            do_sample=do_sample,
            trim_turn=True,
            seed=42,
        )

        print(f"  Base Model      : {base_reply}")
        print(f"  Fine-Tuned Model: {ft_reply}")
        if not ft_reply:
            raise RuntimeError(f"Fine-tuned model returned an empty reply for: {prompt!r}")

    print("\nVerification passed: fine-tuned Empathia model generated valid responses.")


def interactive_chat(
    model: PeftModel, tokenizer: AutoTokenizer, device: str, *, do_sample: bool = False
) -> None:
    """Run an interactive terminal chat loop with conversation memory."""
    print("\nInteractive Empathia Chat (type 'exit' or 'quit' to stop)")
    print("-" * 70)
    history: list[dict[str, str]] = []

    while True:
        try:
            user_input = input("\nYou: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nExiting chat.")
            break

        if not user_input:
            continue
        if user_input.lower() in {"exit", "quit"}:
            print("Goodbye.")
            break

        reply, _ = generate_reply(
            model,
            tokenizer,
            user_input,
            device,
            history=history,
            do_sample=do_sample,
            seed=None,
        )
        history.append({"role": "user", "content": user_input})
        history.append({"role": "assistant", "content": reply})
        print(f"Empathia: {reply}")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Extract and test the Empathia fine-tuned TinyLlama model locally."
    )
    parser.add_argument(
        "--zip",
        type=Path,
        default=DEFAULT_ZIP_PATH,
        help=f"Path to the downloaded Colab zip archive (default: {DEFAULT_ZIP_PATH.name})",
    )
    parser.add_argument(
        "--model-dir",
        type=Path,
        default=DEFAULT_MODEL_DIR,
        help=f"Directory to extract/load the model from (default: {DEFAULT_MODEL_DIR.name})",
    )
    parser.add_argument(
        "--force-extract",
        action="store_true",
        help="Re-extract the zip archive even if the model directory already exists.",
    )
    parser.add_argument(
        "--prompt",
        type=str,
        default=None,
        help="Test a single custom user message.",
    )
    parser.add_argument(
        "--interactive",
        "-i",
        action="store_true",
        help="Start an interactive chat loop after loading.",
    )
    parser.add_argument(
        "--skip-tests",
        action="store_true",
        help="Skip the built-in verification test suite.",
    )
    parser.add_argument(
        "--sample",
        action="store_true",
        help="Use sampling (temperature=0.5, top_p=0.9) instead of deterministic greedy decoding.",
    )
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    do_sample = args.sample

    model_dir = extract_model_archive(args.zip, args.model_dir, force=args.force_extract)
    model, tokenizer, device = load_empathia_model(model_dir)

    if not args.skip_tests and args.prompt is None:
        run_verification_tests(model, tokenizer, device, do_sample=do_sample)

    if args.prompt is not None:
        reply, _ = generate_reply(
            model, tokenizer, args.prompt, device, do_sample=do_sample, seed=42
        )
        print(f"\nUser: {args.prompt}")
        print(f"Empathia: {reply}")

    if args.interactive:
        interactive_chat(model, tokenizer, device, do_sample=do_sample)


if __name__ == "__main__":
    main()

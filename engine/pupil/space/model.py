"""The model itself: the open base model with our LoRA on it. The only file of the demo that needs torch.

Prompt, beginning and way of asking are those of the training (job/train.py). Only one model is in memory:
"before training" is the same one with the LoRA switched off, as in the test after the training.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from types import SimpleNamespace

SECONDS = {True: 15, False: 30}  # of a graphics card on ZeroGPU, at most, for one form. A guess until somebody has measured it there
_ENDLESS = SimpleNamespace(left=lambda: math.inf)


def load(settings: Path, adapter: Path, threads: int = 0):
    """Gives ask(wish, trained) -> what the model wrote."""
    import spaces  # first: on ZeroGPU it stands in for the card until a call begins
    import torch
    from peft import PeftModel
    from transformers import AutoModelForCausalLM, AutoTokenizer

    from pupil.job import train

    s = json.loads(settings.read_text(encoding="utf-8"))
    if threads:
        torch.set_num_threads(threads)
    cuda = torch.cuda.is_available()
    can = getattr(torch.cpu, "get_capabilities", dict)()  # half numbers are slow on a processor that has no units for them
    kind = torch.bfloat16 if cuda or can.get("amx_bf16") else torch.float32
    how = {"revision": s["revision"], "trust_remote_code": False}
    tokenizer = AutoTokenizer.from_pretrained(s["base"], **how)
    model = AutoModelForCausalLM.from_pretrained(s["base"], dtype=kind, use_safetensors=True, attn_implementation="sdpa", **how)
    model = PeftModel.from_pretrained(model, str(adapter)).to("cuda" if cuda else "cpu").eval()

    def write(wish: str, trained: bool) -> str:
        def one() -> str:
            system, most = (s["system"], s["most_written"]) if trained else (s["base_system"], s["base_most"])
            return train.ask(model, tokenizer, system, [{"wish": wish}], most, 1, _ENDLESS, 0)[0] or ""

        if trained:
            return one()
        with model.disable_adapter():
            return one()

    return spaces.GPU(duration=lambda wish, trained: SECONDS[trained])(write)

# What was fixed before the check half was looked at

Written on 25 December 2026, before the first run on the check half. Each setting runs there once.

1. The reader without a model (`python -m evals.contest rules`), with the same search.
2. Eight models, several agents, all searches (words, meaning, often played with): qwen, gemma, gptoss, glm, qwen4, gemma31, gptoss120, deepseek.
3. One agent instead of several: gemma, gemma31.
4. Only words, only meaning: gemma.
5. Thinking: gptoss-think, and gemma31-think if the purse allows it. gemma-think is left out: in the trial one answer took 10 to 59 seconds, and our server waits 9.
6. The judge is GLM-5.3-Flash with little thinking (none was planned, but the service refuses that), which takes no part in the contest. It gets the 50 cases once. It counts only with kappa of at least 0.6 and at most two cases two marks apart. No other judge is tried after it.

What decides: the mark "right" on the check half, then time and units. A model that Cloudflare gives away wins against a stronger one unless the range of the difference leaves out 0.

Files: `<variant>.jsonl` every answer of a model, also from the runs with older prompts; `vectors.jsonl` the wishes as numbers; `spent.jsonl` the purse; `answers/` what the exam marks.
The answers in `gptoss120.jsonl` and `gptoss.jsonl` come from one provider each; a few from another provider were thrown away, and so were 42 of the two Gemmas that should have thought and did not.

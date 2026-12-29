---
title: Wish to search form
emoji: 🎵
colorFrom: green
colorTo: gray
sdk: gradio
sdk_version: 6.34.0
python_version: "3.12.12"
app_file: app.py
license: mit
short_description: A small model before and after training, on song wishes
models:
  - Qwen/Qwen3-1.7B
  - NAME/song-wish-form-qwen3-1.7b-lora
preload_from_hub:
  - Qwen/Qwen3-1.7B config.json,generation_config.json,merges.txt,model-00001-of-00002.safetensors,model-00002-of-00002.safetensors,model.safetensors.index.json,tokenizer.json,tokenizer_config.json,vocab.json 70d244cc86ccca08cf5af4e1e306ecf908b1ad5e
tags:
  - mcp-server
  - music
  - hindi
---

# From a wish to a search form

Write what you want to hear, in English, Hindi or Hinglish. A small AI model fills in a search form, once as its makers gave it out and once after our training. Then our own search finds songs for the trained model's form, with reasons and their sources.

- **This is an AI and a study.** It makes mistakes. How many, and where, is in the [model card](https://huggingface.co/NAME/song-wish-form-qwen3-1.7b-lora).
- **It can't** chat, play music, or name songs outside our list. The songs come from the search, never from the model.
- **Nothing that you write is stored or logged by us.** Hugging Face runs the machine and has its own privacy rules.
- **Data:** [MusicBrainz](https://musicbrainz.org), [ListenBrainz](https://listenbrainz.org), [Wikidata](https://www.wikidata.org), all CC0. No covers, no clips, no lyrics.
- **For other programs (MCP):** one tool, `songs_for_a_wish`, at `/gradio_api/mcp/`.

The website with the larger search: [Song Next Door](https://listen.song-nextdoor.workers.dev). The code is under the MIT licence.

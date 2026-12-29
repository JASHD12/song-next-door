# Outside facts and where they come from

Checked on 23 December 2026, unless a line says otherwise.

## Data

| Fact | Source |
|---|---|
| Listening history: file `listenbrainz-spark-dump-2852-20261215-000003-full.tar`. The file `COPYING` inside it is CC0 1.0 (public domain) | [Full exports](https://data.metabrainz.org/pub/musicbrainz/listenbrainz/fullexport/) |
| Artists, their countries and other names: MusicBrainz. Core data is CC0 | [Data licence](https://musicbrainz.org/doc/About/Data_License) |
| Film titles and years: Wikidata, CC0 | [Licensing](https://www.wikidata.org/wiki/Wikidata:Licensing) |
| MetaBrainz asks users of its data to sign up. "Non-profit Organizations", also for authors of open-source software: $0. Companies with public products: from $100 a month | [Account types](https://metabrainz.org/supporters/account-type) |

ListenBrainz members chose to publish their listening history. Even so, `data/` says nothing about who they are: listeners have new numbers, only the month of a play is kept, and titles that fewer than five of them played are left out, because some were names of private files with phone numbers in them.

## Apple

| Fact | Source |
|---|---|
| About 20 calls a minute. Clips and covers only near a store badge that links to the song, with "provided courtesy of iTunes", streamed only, not saved or cached, not for entertainment apart from promotion, not to promote other goods or services. They must go at once if Apple asks | [Search API, with the legal text at the end](https://performance-partners.apple.com/search-api) |
| The badge file, unchanged | [Apple's marketing tools](https://toolbox.marketingtools.apple.com/api/v2/badges/listen-on-apple-music/badge/en-us) |
| At least 30 pixels high, with empty space around it | [Apple Music identity guidelines](https://marketing.services.apple/apple-music-identity-guidelines) |
| India charts by language, for example Kannada, no key needed. Browsers may ask directly (`access-control-allow-origin: *`), Cloudflare's machines get 403 (29 December 2026) | [Chart file](https://itunes.apple.com/in/rss/topsongs/limit=60/genre=100036/json) |
| India chart, 100 songs, no key needed | [Chart file](https://rss.marketingtools.apple.com/api/v2/in/music/most-played/100/songs.json) |
| Song details by number. Browsers may ask directly (`access-control-allow-origin: *`) | [Example](https://itunes.apple.com/lookup?id=1635014240&country=IN) |

The legal text names the older badges "Download on iTunes" and "Download on App Store". We use today's "Listen on Apple Music" badge and the link that Apple returns with each song.

Checked on 23 December 2026: Apple knew all 199 songs we asked for, each with a clip and a cover. They were the 50 best-known songs of our list and 149 drawn at random. Clips came from `audio-ssl.itunes.apple.com`, covers from `mzstatic.com`.

## YouTube, and everything about full songs

Rules, prices, laws and measurements have their own file: [WHOLE-SONGS.md](WHOLE-SONGS.md).

| Fact | Source |
|---|---|
| The player's script, its functions, events and error numbers | [IFrame Player API](https://developers.google.com/youtube/iframe_api_reference) |
| The icon file, unchanged: red, 20 pixels, from the archive "small-use YouTube Icons". It must link to YouTube | [Branding guidelines](https://developers.google.com/youtube/terms/branding-guidelines) |

## Cloudflare

| Fact | Source |
|---|---|
| Plain files: free and without limit | [Billing and limits](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) |
| Code: 100,000 calls a day on the free plan | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) |
| Database: 100,000 rows written and 5 million read a day on the free plan | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) |
| Limits per address and per page load | [Rate limit setting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) |
| Files: 20,000 for each version on the free plan. The site has 15,317, one for each song and two lists of data; that leaves room for about 4,600 more songs | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) |
| Cloudflare builds from GitHub: 3,000 minutes a month on the free plan | [Limits of builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) |

## GitHub Pages, for the test copy

Checked on 24 December 2026.

| Fact | Source |
|---|---|
| A site may have 1 GB, about 100 GB of traffic a month, and 10 minutes to go online. It is not meant as free hosting for a business | [Limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) |
| Visitors' internet addresses are logged and stored for security | [What is GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection) |

## What shaped the pages

| Fact | Source |
|---|---|
| Most common phone screen in India: 360 × 800 pixels, 15.4% | [StatCounter](https://gs.statcounter.com/screen-resolution-stats/mobile/india) |
| Used for music in India: YouTube 32%, Spotify 31%, Amazon Music 17%, JioSaavn 16%, Gaana 11%, Apple Music 8% (15,373 people) | [EY and IMI, 2026](https://www.musicbusinessworldwide.com/files/2026/08/IMIxEY-final-report-How-India-listens-streams-and-pays-for-music-1.pdf) |
| What WhatsApp needs for a link preview | [Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews) |

## Method

| Fact | Source |
|---|---|
| Simple neighbour methods mostly match or beat neural ones at guessing the next item | [Ludewig and others, 2019](https://arxiv.org/abs/1910.12781) and [Latifi and others, 2020](https://arxiv.org/abs/2011.03424) |
| The linear model we compared with | [Choi and others, 2021](https://arxiv.org/abs/2103.16104) |

## For the ML plan

Read at the source on 24 December 2026, for `docs/ML-PLAN.md`.

**Prices, market and law**

| Fact | Source |
|---|---|
| Spotify in India: Standard ₹139 a month, Student ₹69, Platinum ₹299. AI DJ and AI playlists only in Platinum | [Spotify Premium India](https://www.spotify.com/in-en/premium/) |
| Apple Music in India: ₹139 a month, family ₹229, students ₹69 | [Apple Music India](https://www.apple.com/in/apple-music/) |
| Of people who never paid for music, 42% say YouTube has all they need for free, 33% find the price too high. What others pay for: no adverts 44%, playing in any order 38%, quality 36%, downloads 27%. Survey of 15,373 smartphone users, March and April 2026 | [EY and IMI](https://www.musicbusinessworldwide.com/files/2026/08/IMIxEY-final-report-How-India-listens-streams-and-pays-for-music-1.pdf) |
| 178 million people in India stream music, about 14 million pay. Streams by language: Hindi 59%, Punjabi 9, Tamil 7, Telugu 6, Bhojpuri 4, Kannada 3, Marathi, Malayalam, Haryanvi and Bengali 2 each, others 5 | [FICCI and EY, 2026](https://aidcf.com/wp-content/uploads/FICCI-EY-Media-and-Entertainment-Report-2026_reduced.pdf) |
| JioSaavn, year to March 2026: revenue ₹343.9 crore, licence fees ₹193.7 crore (56%), loss about ₹54 crore | [Company filing](https://www.ril.com/sites/default/files/2026-05/Saavn_Media_Limited.pdf) |
| The licence by law that radio stations can use "has no application to any internet-based offering". An own player would need a deal with every label | [Bombay High Court, 20 October 2022](https://www.livelaw.in/pdf_upload/ordjud-35-495797.pdf) |
| India's privacy rules, published 13 November 2025. Rules 3, 5 to 16, 22 and 23 start eighteen months later | [MeitY](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf) |

**Which data may train a model**

| Data | May we? | Source |
|---|---|---|
| ListenBrainz plays, MusicBrainz core data | Yes, CC0. Companies are asked to support MetaBrainz | [MetaBrainz datasets](https://metabrainz.org/datasets/postgres-dumps) |
| MusicBrainz' canonical file: one line for each recording, with title, artists and album. 2.4 GB, no release dates | Yes, CC0 | [Derived datasets](https://metabrainz.org/datasets/derived-dumps) |
| AcousticBrainz: tempo, key, loudness and guessed moods of recordings, by MusicBrainz number. Closed for new data since 2022. Checked on 25 December 2026: the start page says that all of its data is CC0, and the service still answers. The programs that made the guesses are not free for business (CC BY-NC-SA 4.0); we did not use them, only their published results | Yes, CC0 | [AcousticBrainz](https://acousticbrainz.org/), [data files of June 2022](https://acousticbrainz.org/download), [licence of the models](https://essentia.upf.edu/models.html) |
| MusicBrainz tags and other "supplementary data" | No. Non-commercial use only (CC BY-NC-SA 3.0) | [Data licence](https://musicbrainz.org/doc/About/Data_License) |
| MLHD+ listening histories | No. "Non-commercial use only" | [Derived datasets](https://metabrainz.org/datasets/derived-dumps) |
| #nowplaying: 126 million plays from Twitter, 2019 | Yes, with credit (CC BY 4.0). The share of Indian songs is unknown | [Zenodo](https://zenodo.org/records/2594483) |
| Apple | Stay out. "You may not use the Services, Content, or any outputs from the Services or Content, to train, fine-tune, or improve any artificial intelligence model or other software." It is unclear if that covers the open lookup and the chart lists | [Apple's terms for India, 14 September 2026](https://www.apple.com/legal/internet-services/itunes/in/terms-en.html) |
| Apple, only to find song numbers | Yes. The lookup may be used "to create mappings between your content library and the digital catalog" | [Search API](https://performance-partners.apple.com/search-api) |
| Spotify | No. No training on its content, and no crawling or scraping "whether manually or by automated means" | [Developer policy, from 7 January 2027](https://developer.spotify.com/policy), [user rules](https://www.spotify.com/in-en/legal/user-guidelines/) |
| YouTube | No derived data, no player in the background | [Developer policies](https://developers.google.com/youtube/terms/developer-policies) |
| Last.fm, Deezer, JioSaavn, Musixmatch | No | [Last.fm](https://www.last.fm/api/tos), [Deezer](https://developers.deezer.com/termsofuse), [JioSaavn](https://www.jiosaavn.com/corporate/terms/), [Musixmatch](https://about.musixmatch.com/apiterms) |

**Method**

| Fact | Source |
|---|---|
| 250 people, 50 for each method, almost 80% from the US, scale from 1 to 7. "I liked this radio": simple neighbours 5.98, Spotify 5.37. "I discovered unknown songs that I liked": Spotify 5.22, simple neighbours 4.06. The method with the most likes was worse in almost everything else | [Ludewig and others, 2019](https://arxiv.org/abs/1910.12781) |
| Simple neighbours beat a Transformer at 46 million plays (0.0781 against 0.0748) and lost at 467 million (0.0708 against 0.0754) | [Yandex, 2025](https://arxiv.org/abs/2505.22238) |
| New songs: a learned mix of similar songs finds 0.184 of the right ones, the plain average of the singer's songs 0.061 | [ACARec, 2026](https://arxiv.org/html/2604.07090) |
| Several methods blended by a second model beat each single one | [Winner of the 2018 playlist contest](https://www.cs.toronto.edu/~mvolkovs/recsys2018_challenge.pdf) |
| Apple's lists by language: 100 songs at most, one address for each list. Their own title says "iTunes Store: Top Songs", so they count sales, not plays | [Example: Tamil](https://itunes.apple.com/in/rss/topsongs/limit=100/genre=1264/json) |

**Found by research helpers, not read a second time:** the prices for labelling (₹45 to ₹130 with the smallest language models, ₹890 to ₹2,560 with middle ones, ₹1,780 to ₹5,130 with large ones); the cost of 100,000 visitors a month; the gain expected from a blend; that nobody offers open mood labels for Indian songs; and how many Indian films the open lists know (Wikidata films with a composer: Kannada 1,539, Bengali 1,016, Marathi 175, Bhojpuri 6).

### Sequence model and vectors for new songs, links opened on 29 December 2026

| What | Where | Used for |
|---|---|---|
| PyTorch 2.16.0 for the processor. Its package names BSD-3-Clause, BSD-2-Clause, MIT, Apache 2.0, BSL 1.0, ISC and Zlib, all open | [Documentation](https://docs.pytorch.org/docs/2.16/) | Training and asking, only in the lab |
| SASRec, a small Transformer over what was played | [Kang and McAuley, 2018](https://arxiv.org/abs/1808.09781) | The kind of model in `engine/lab/seq_model.py` |
| BPR, each pair of a better and a worse song alone | [Rendle and others, 2009](https://arxiv.org/abs/1205.2618) | The older rival in the experiment `preference` |
| Softmax-DPO, one better song against several worse ones | [Chen and others, 2024](https://arxiv.org/abs/2406.09215), equation 11 | The loss in the experiment `preference`. The paper draws the worse songs by chance; ours also come from today's engine |
| DPO | [Rafailov and others, 2023](https://arxiv.org/abs/2305.18290) | Where Softmax-DPO comes from |

EmbeddingGemma 2 (Apache 2.0, see "Models for Ask for a song") made the vectors of the texts. It was not trained further.

## Moods and occasions, step 5 of the ML plan

Read on 24 December 2026, without an account.

| Fact | Source |
|---|---|
| Pro includes $2.00 a month, for all of Hugging Face's computing together, not only for language models. It is used up before anything else | [Prices of Inference Providers](https://huggingface.co/docs/inference-providers/en/pricing), [Pro](https://huggingface.co/docs/hub/en/pro) |
| Beyond that one pays with credits bought before. At a balance of $0 Inference Providers stop, unless "automatic recharge" is switched on. Cards from India are not accepted for this at the moment | [Billing](https://huggingface.co/docs/hub/en/billing) |
| Only organisations are said to have a spending limit. We found none for a single person, so our own counter has to stop | [Prices of Inference Providers](https://huggingface.co/docs/inference-providers/en/pricing) |
| Hugging Face adds nothing to the provider's price | the same page |
| Prices for each model and provider. A public list, no key needed | [List of models](https://router.huggingface.co/v1/models) |
| `name:provider` goes to that provider only, or fails. Without it another one may take over, at another price. OpenRouter carries out the routing | [Routing](https://huggingface.co/docs/inference-providers/en/routing) |
| Hugging Face stores neither question nor answer, and keeps logs without user data for up to 30 days | [Security](https://huggingface.co/docs/inference-providers/en/security) |
| OpenRouter stores no prompts unless one agrees, apart from checks for abuse. It samples a few without a name, to sort them by topic | [Data collection](https://openrouter.ai/docs/guides/privacy/data-collection) |
| DeepInfra does not store, log or train on questions and answers to open models | [Data privacy](https://deepinfra.com/docs/data), [terms](https://deepinfra.com/terms) |

| Model at DeepInfra | Licence | $ per million tokens, read / written | 200 songs | All 12,634 |
|---|---|---|---|---|
| Small: [Qwen4-35B-A3B](https://huggingface.co/Qwen/Qwen4-35B-A3B) | [Apache 2.0](https://huggingface.co/Qwen/Qwen4-35B-A3B/blob/main/LICENSE) | 0.06 / 0.36 | $0.002 to $0.004 | $0.15 to $0.25 |
| Medium: [gemma-4-31B-it](https://huggingface.co/google/gemma-4-31B-it) | [Apache 2.0](https://ai.google.dev/gemma/docs/gemma_4_license) | 0.20 / 0.40 | $0.006 to $0.010 | $0.35 to $0.65 |
| Large: [DeepSeek-V4.1-Flash-1214](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214) | [MIT](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214/blob/main/LICENSE) | 0.098 / 0.294 | $0.003 to $0.005 | $0.18 to $0.34 |

The costs come from our real questions, counted with each model's own tokenizer, ten songs in a call, three tags for every song, no answer asked for twice. The higher number also counts the description of the answer's form, because we do not know if the provider charges it. Neither licence sets a condition for what a model writes, so we may keep the tags and show them. That is our reading, not a lawyer's.

The contest of models for "Ask for a song" (docs/AI.md, section 9) used three of these and six more through the same router: [Qwen3-30B-A3B](https://huggingface.co/Qwen/Qwen3-30B-A3B), [gemma-4-26B-A4B-it](https://huggingface.co/google/gemma-4-26B-A4B-it), [gpt-oss-20b](https://huggingface.co/openai/gpt-oss-20b) and [gpt-oss-120b](https://huggingface.co/openai/gpt-oss-120b) (Apache 2.0), [GLM-4.7-Flash](https://huggingface.co/zai-org/GLM-4.7-Flash) and, as judge, [GLM-5.3-Flash](https://huggingface.co/zai-org/GLM-5.3-Flash) (MIT). Providers and prices of that day: `MODELS` in `engine/evals/contest.py`. They read only invented wishes and our open facts about songs. Cloudflare's units: [prices](https://developers.cloudflare.com/workers-ai/platform/pricing/).

## Models for "Ask for a song"

Read on 25 December 2026. All run offline on our processor to make the files; Cloudflare serves models of the same name for the wish of a visitor.

| Model, version (commit) | Licence at Hugging Face | At Cloudflare |
|---|---|---|
| [Qwen3-Embedding-0.6B](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B), 97b0c61 | Apache 2.0, not gated | [`@cf/qwen/qwen3-embedding-0.6b`](https://developers.cloudflare.com/workers-ai/models/qwen3-embedding-0.6b/), $0.0118 per million tokens. The page names no setting for the size |
| [embeddinggemma-2](https://huggingface.co/google/embeddinggemma-2), f9972ac | Apache 2.0, not gated. (The older embeddinggemma-300m is gated) | [`@cf/google/embeddinggemma-2`](https://developers.cloudflare.com/workers-ai/models/embeddinggemma-2/), $0.0017 per million tokens, 128, 256, 512 or 768 numbers |
| [bge-reranker-base](https://huggingface.co/BAAI/bge-reranker-base), 2cfc18c | MIT | [`@cf/baai/bge-reranker-base`](https://developers.cloudflare.com/workers-ai/models/bge-reranker-base/), $0.00311 per million tokens |

| Fact | Source |
|---|---|
| `wrangler deploy` makes KV, R2, D1 and some others by itself, also from GitHub. Vectorize is not on that list | [Wrangler configuration](https://developers.cloudflare.com/workers/wrangler/configuration/) |
| The token that Workers Builds makes has no right for Vectorize | [Builds configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) |
| An index is made with Wrangler, the `cf` tool or the REST API. The pages do not name the dashboard. Its size can't be changed later | [Create indexes](https://developers.cloudflare.com/vectorize/best-practices/create-indexes/) |
| Vectorize, free: 5 million numbers stored, 30 million asked for in a month; (songs + questions) x numbers count | [Pricing](https://developers.cloudflare.com/vectorize/platform/pricing/) |
| Up to 1,000 vectors in one call from a Worker | [Limits](https://developers.cloudflare.com/vectorize/platform/limits/) |
| Workers, free: 10 ms of processor time for a request, 128 MB, 50 calls to others and 1,000 to Cloudflare's own services; one file of the site 25 MiB at most | [Limits](https://developers.cloudflare.com/workers/platform/limits/) |

## The music graph

Read and fetched on 25 December 2026. Only facts under CC0 are in `ask/<version>/graph.json` and `graph-numbers.json`.

| What we take | From where | Licence |
|---|---|---|
| Which recording is on which album, first dates, who is credited, and the works with composers, lyricists and language of the words | MusicBrainz, weekly file `fullexport/20261216-002810/mbdump.tar.bz2`, 7 GB. It has the core data only; tags and ratings are in other files, which we do not read | [Core data: CC0](https://musicbrainz.org/doc/About/Data_License) |
| Films and series of India, Pakistan and Bangladesh, and others with the names we need: names, first year, composers (P86), language (P364), soundtrack (P406) | [Wikidata Query Service](https://query.wikidata.org/) | [CC0](https://www.wikidata.org/wiki/Wikidata:Licensing) |
| People: names, MusicBrainz number (P434), what they do (P106), members of groups (P527, P463) | the same | the same |
| "Sung by a woman": what Wikidata states as sex or gender (P21) of a singer. Where it says nothing, we say that we do not know. Never guessed from a name. The answer names the item, so that a mistake can be corrected there | the same | the same |
| Names of films and singers as listeners' files write them | ListenBrainz, see "Data" above | CC0 |

| Rule | Source |
|---|---|
| MusicBrainz' server: one question a second for each address; faster ones are all turned away. For many songs the weekly file is meant | [Rate limiting](https://musicbrainz.org/doc/MusicBrainz_API/Rate_Limiting) |
| Wikidata's query service: 60 seconds of work in each 60 seconds, 5 questions at once. We ask one at a time | [Query limits](https://www.mediawiki.org/wiki/Wikidata_Query_Service/User_Manual) |

The film articles of the English Wikipedia (CC BY-SA 4.0) were read to check thirty answers. Nothing of them is in our files.

## Others who do something similar

[Gaana](https://apps.apple.com/us/app/id585270521) recommends songs inside its own app. [Spotalike](https://spotalike.com/en) makes lists of similar songs in general. [reZonance](https://github.com/rezonance-india/rezonance) is a hobby project. In three web searches we found no public website made for Indian songs. That is not proof that there is none.

## The phone app

Everything from here to "Other parts" was checked on 24 December 2026, unless a line says otherwise. `HANDOVER-APP.md` uses these facts. Every address was opened by a script that day. Three pages refuse scripts (Business of Apps, the Musi decision, the report to the US stock exchange), so open them in a browser.

### How Spotify is made

| Fact | Source |
|---|---|
| Two native apps, in Swift and in Kotlin | [Job advert](https://builtin.com/job/senior-client-engineer-core-experience-formats-foundations/9448424) |
| A shared core in C++ | [Job advert](https://builtin.com/job/senior-c-engineer-core-experience/7297465) |
| More than 200 engineers on the iPhone app (2023) | [Spotify Engineering](https://engineering.atspotify.com/2023/10/switching-build-systems-seamlessly) |
| Computer and web share one user interface in React | [Spotify Engineering](https://engineering.atspotify.com/2021/4/building-the-future-of-our-desktop-apps) |
| The library is kept sorted on the phone | [Spotify Engineering](https://engineering.atspotify.com/2020/05/spotify-modernizes-client-side-architecture-to-accelerate-service-on-all-devices) |
| Songs are fetched in pieces of about 512 kB | [Spotify Engineering](https://engineering.atspotify.com/2018/08/smoother-streaming-with-bbr) |
| Loudness −14 LUFS | [Spotify for Artists](https://support.spotify.com/us/artists/article/loudness-normalization/) |
| Free plan: about 24, 96 or 160 kbit/s | [Spotify Support](https://support.spotify.com/us/article/audio-quality/) |
| A release every week, first to 1% of people | [Part 1](https://engineering.atspotify.com/2025/4/how-we-release-the-spotify-app-part-1), [part 2](https://engineering.atspotify.com/2026/2/how-we-release-the-spotify-app-part-2) |
| Switches with built-in values | [Spotify Engineering](https://engineering.atspotify.com/2020/10/spotifys-new-experimentation-platform-part-1/) |
| The size of the app is watched | [Spotify Engineering](https://engineering.atspotify.com/2023/11/the-what-why-and-how-of-mastering-app-size) |
| Search: exact and similar words first, meaning on top | [Spotify Engineering](https://engineering.atspotify.com/2022/03/introducing-natural-language-search-for-podcast-episodes) |
| Picks: songs that share playlists, plus the sound itself | [Spotify Research](https://research.atspotify.com/2025/9/generalized-user-representations-for-large-scale-recommendations) |
| July to September 2026: 788 million users, 7,284 employees, €417 million for research and development | [Report to the US stock exchange](https://www.sec.gov/Archives/edgar/data/0001639920/000114036126040435/ef20084028_ex99-1.htm) |
| About two-thirds of its income from music goes to the owners of the music | [Spotify newsroom](https://newsroom.spotify.com/2026-01-28/2025-music-industry-payouts-whats-next-for-artists/) |

### Free music in India

| Fact | Source |
|---|---|
| Full songs, free with adverts: Spotify | [Spotify newsroom](https://newsroom.spotify.com/2025-09-15/free-experience-updates-features-tips/) |
| The same: YouTube Music | [YouTube Music help](https://support.google.com/youtubemusic/answer/6313529?hl=en-IN) |
| The same: JioSaavn | [Jio help](https://www.jio.com/help/faq/jio-apps/jiosaavn/do-i-have-to-pay-for-using-features-in-jiosaavn) |
| The same: Amazon Music, since July 2026 | [About Amazon](https://www.aboutamazon.in/news/entertainment/amazon-music-unlimited-india-price-plans) |
| 178 million listeners, 14.4 million of them pay. Hindi has 59% of the plays, Punjabi 9%, Tamil 7%, Telugu 6% | [EY report](https://www.ey.com/content/dam/ey-unified-site/ey-com/en-in/insights/media-entertainment/documents/ey-stories-scale-and-impact-unlocking-indias-media-and-entertainment-economy.pdf) |
| People find songs through recommendations (65%) and friends (55%) | [Article about the EY report](https://indiantelevision.com/iworld/ey-report-values-indias-music-economy-at-rs17400-crore-in-2025/) |
| Android has 94.75% of phones in India | [Statcounter](https://gs.statcounter.com/os-market-share/mobile/india) |
| Music apps worldwide: 3.5% of new users are still there after 30 days (2024). We read this in a search result only, because the page refuses machines | [Business of Apps](https://www.businessofapps.com/data/music-app-benchmarks) |

### Music rights

| Fact | Source |
|---|---|
| Copyright Act: written licences by the owner (30, 30A with 19), five years and India if the paper is silent (19), owners may license their own works, and the business of licensing words and tunes inside films and recordings goes through a registered society (33), words and tune are protected for the writer's life and 60 years (22), recordings for 60 years after publication (27) | [Copyright Act, 1957](https://indiacode.gov.in/server/api/core/bitstreams/696240f0-b1ef-42f3-972d-9d03b1a6066f/content) |
| Playing without permission: six months to three years, and ₹50,000 to ₹2 lakh | [Section 63](https://www.advocatekhoj.com/library/bareacts/copyright/63.php) |
| "Grant of licence or any agreement entered into by the author of literary and musical works other than the assignment to their heirs or to a copyright society or a collecting society as the case may be, is void" (paragraph 83, May 2026). The case was about a label's licence, and lawyers' articles describe it more narrowly. We found nothing about an appeal | [Vodafone Idea against IPRS, 2026:CHC-OS:170-DB](https://iprmentlaw.com/wp-content/uploads/2026/05/IPRS-vs-vodafone.pdf) |
| IPRS price list of 2025, free on-demand streaming: 15% of the price per play, which counts as at least 10 paisa, or 25% of what the labels get, whichever is more, plus a yearly minimum without a figure. For streaming that listeners cannot choose, the minimum is ₹15 lakh. The paper was put before the members for approval. We did not check if they approved it | [Tariff scheme, pages 13 to 16](https://iprs.org/wp-content/uploads/2025/08/Annexure-A-to-55th-AGM-Notice-Tariff-Scheme.pdf) |
| The law's fixed licence for radio does not cover internet services | [Ruling](https://www.livelaw.in/pdf_upload/ordjud-35-495797.pdf) |
| A label got about ₹0.10 per free play (2023) | [Saregama, talk with investors](https://nsearchives.nseindia.com/corporate/SAREGAMA_09112023213452_Q2investortranscript.pdf) |
| Gaana paid 206% of its income for songs in the year to March 2023 | [Entrackr](https://entrackr.com/2023/11/gaana-continues-to-lose-rhythm-as-revenue-shrinks-45-in-fy23) |
| The heads of the music search Guruji were arrested in 2010 | [Bar and Bench](https://www.barandbench.com/news/copyright-violation-puts-guruji-ceo-jail) |
| After a complaint about copyright: 36 hours | [Law firm's summary](https://ssrana.in/ufaqs/take-down-notice-under-copyright-rules-2013) |
| Uploads by users bring many duties | [IT Rules](https://www.mib.gov.in/sites/default/files/2026-05/it-rules-2021-2.pdf) |
| The main duties of the privacy law start in May 2027. Under 18 is a child | [DPDP Rules](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf) |
| Trademark: ₹4,500 per class online for a person or small company | [Official fees](https://www.ipindia.gov.in/pages/trade-marks/learn/forms-and-official-fees) |

"Crores a year" for a full film catalogue is our estimate from these old prices, not an offer from anybody.

### Other services we do not build on

| Fact | Source |
|---|---|
| YouTube: no sound from a player that is out of sight, no sound without picture, nothing over the player | [Developer policies](https://developers.google.com/youtube/terms/developer-policies) |
| Musi, which played YouTube's songs in its own app, lost in court against Apple | [Decision](https://www.musicbusinessworldwide.com/files/2026/03/Apple-v-Musi-decision.pdf) |
| Spotify's tools: five users, or a registered business | [Update of December 2026](https://developer.spotify.com/blog/2026-12-08-updates-to-spotify-for-developers), [policy](https://developer.spotify.com/policy) |
| Spotify's name and look | [Design rules](https://developer.spotify.com/documentation/design) |
| Links into Spotify's app | [Content linking](https://developer.spotify.com/documentation/android/tutorials/content-linking) |
| JioSaavn's access is closed | [Policy](https://www.jiosaavn.com/corporate/api-policy) |
| Saraga: 357 classical recordings, not for commercial use | [Project](https://mtg.github.io/saraga), [licence](https://zenodo.org/records/4301737) |
| Audius: its own licence | [Open music licence](https://audius.org/open-music-license.pdf) |

### Technology

| Fact | Source |
|---|---|
| iPhone builds without a Mac | [Expo FAQ](https://docs.expo.dev/faq/) |
| Free plan: 15 Android and 15 iPhone builds a month | [Expo prices](https://expo.dev/pricing) |
| Expo 58: Node 22.13, Android 7, iOS 16.4 and Xcode 26.4 or newer | [Expo versions](https://docs.expo.dev/versions/v58.0.0/) |
| Expo's build service makes and keeps signing keys | [App credentials](https://docs.expo.dev/app-signing/app-credentials/) |
| Sound, playlists, lock screen | [expo-audio](https://docs.expo.dev/versions/v58.0.0/sdk/audio/) |
| Pictures and their storage | [expo-image](https://docs.expo.dev/versions/v58.0.0/sdk/image/) |
| Changing links before the app opens them | [Native intent](https://docs.expo.dev/router/advanced/native-intent/) |
| `.easignore` takes the place of `.gitignore` | [Expo](https://docs.expo.dev/build-reference/easignore/) |
| GitHub's machines are free for public repos. The Linux ones can run an Android emulator quickly | [GitHub](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) |
| Tests on emulators: Maestro, with Java 17 or newer | [Maestro](https://docs.maestro.dev/maestro-cli/how-to-install-maestro-cli), [emulator on GitHub](https://github.com/ReactiveCircus/android-emulator-runner) |
| Android looks at the path of a link, not at what follows a `?`. Only Android 15 can do that | [Filter for links](https://developer.android.com/guide/topics/manifest/uri-relative-filter-group-element) |
| React Native Track Player asks for a paid licence | [Prices](https://rntp.dev/pricing) |
| Android's own backup: 25 MB per app, without the cache folder | [Android](https://developer.android.com/identity/data/autobackup) |
| Media controls need no notification permission | [Android](https://developer.android.com/develop/ui/views/notifications/notification-permission) |
| The good encoder for HE-AAC is not in ready-made ffmpeg | [ffmpeg](https://trac.ffmpeg.org/wiki/Encode/AAC) |
| R2: 10 GB, 1 million writes and 10 million reads a month free, traffic free | [Prices](https://developers.cloudflare.com/r2/pricing/) |
| R2 asks for a subscription with payment, also for free use | [First steps](https://developers.cloudflare.com/r2/get-started/) |
| R2's own `r2.dev` address is limited and only for trying out | [Public buckets](https://developers.cloudflare.com/r2/buckets/public-buckets/) |
| Files of the website cannot be fetched in pieces, so songs do not belong there | [Cloudflare](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/) |
| Sound fingerprints: free for non-commercial use, or paid | [AcoustID](https://acoustid.org/webservice), [AudD](https://audd.io/) |

### Stores

| Fact | Source |
|---|---|
| Google Play: US$25 once | [Google](https://support.google.com/googleplay/android-developer/answer/6112435?hl=en) |
| New personal accounts: 12 testers for 14 days in a row | [Google](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en) |
| Google shows legal name, country and the developer's email address, and the full address if the app earns money | [Google](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en) |
| Rollout in stages: only for updates, not for the first release | [Google](https://support.google.com/googleplay/android-developer/answer/6346149?hl=en), [Apple](https://developer.apple.com/help/app-store-connect/update-your-app/release-a-version-update-in-phases/) |
| Active users and how many stay are shown in the console | [Google](https://support.google.com/googleplay/android-developer/answer/139628?hl=en) |
| Background sound: a form and a video | [Google](https://support.google.com/googleplay/android-developer/answer/13392821?hl=en) |
| Written permission for somebody else's songs can be sent in before the launch | [Google](https://support.google.com/googleplay/android-developer/answer/6320428?hl=en) |
| Age groups, and local laws about children | [Google](https://support.google.com/googleplay/android-developer/answer/9867159?hl=en) |
| No copies of other apps' look or name | [Google](https://support.google.com/googleplay/android-developer/answer/9888374) |
| Libraries must fit 16 KB pages | [Android](https://developer.android.com/guide/practices/page-sizes) |
| App Store: consent for data about use, even without names (5.1.1), no hidden features (2.5.19), background sound only for its purpose (2.5.4), no copies (4.1), more than a website (4.2), permission for others' content (5.2) | [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/) |
| What counts as "product interaction" | [Apple](https://developer.apple.com/app-store/app-privacy-details/) |
| People in India sign up only in the Apple Developer app. A person's legal name is shown as the seller | [Apple](https://developer.apple.com/support/enrollment/) |

### Links between website and app

| Fact | Source |
|---|---|
| Android asks the website for `/.well-known/assetlinks.json` before a link opens the app | [Android](https://developer.android.com/training/app-links/configure-assetlinks) |
| The fingerprints of an app's keys stand in Play Console | [Google](https://support.google.com/googleplay/android-developer/answer/9842756) |
| Every app needs a privacy policy at a web address | [Google](https://support.google.com/googleplay/android-developer/answer/10144311) |
| iPhones ask for `/.well-known/apple-app-site-association`, which names the Team ID | [Apple](https://developer.apple.com/documentation/xcode/supporting-associated-domains) |

Prices in rupees use US$1 = ₹92.4.

## Other parts

- Letter keys must be possible to switch off: [WCAG 2.1.4](https://www.w3.org/WAI/WCAG22/Understanding/character-key-shortcuts.html).
- The phone's Back closes a panel where the browser has [CloseWatcher](https://developer.mozilla.org/en-US/docs/Web/API/CloseWatcher).
- Font: [Anek Latin](https://fonts.google.com/specimen/Anek+Latin), SIL Open Font License, text in `site/public/fonts/OFL.txt`. Cut down to one weight and the letters that the site needs.
- Example songs in `check/` with numbers 1 to 7 are made up.

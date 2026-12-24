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
| India charts by language, for example Kannada, no key needed | [Chart file](https://itunes.apple.com/in/rss/topsongs/limit=60/genre=100036/json) |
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

| Files: 20,000 for each version on the free plan. The site has about 12,300 | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) |
| Cloudflare builds from GitHub: 3,000 minutes a month on the free plan | [Limits of builds](https://developers.cloudflare.com/workers/ci-cd/builds/limits-and-pricing/) |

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

## Others who do something similar

[Gaana](https://apps.apple.com/us/app/id585270521) recommends songs inside its own app. [Spotalike](https://spotalike.com/en) makes lists of similar songs in general. [reZonance](https://github.com/rezonance-india/rezonance) is a hobby project. In three web searches we found no public website made for Indian songs. That is not proof that there is none.

## Other parts

- Font: [Anek Latin](https://fonts.google.com/specimen/Anek+Latin), SIL Open Font License, text in `site/public/fonts/OFL.txt`. Cut down to one weight and the letters that the site needs.
- Example songs in `check/` with numbers 1 to 7 are made up.

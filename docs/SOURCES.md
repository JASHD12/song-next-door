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

## Others who do something similar

[Gaana](https://apps.apple.com/us/app/id585270521) recommends songs inside its own app. [Spotalike](https://spotalike.com/en) makes lists of similar songs in general. [reZonance](https://github.com/rezonance-india/rezonance) is a hobby project. In three web searches we found no public website made for Indian songs. That is not proof that there is none.

## Other parts

- Font: [Anek Latin](https://fonts.google.com/specimen/Anek+Latin), SIL Open Font License, text in `site/public/fonts/OFL.txt`. Cut down to one weight and the letters that the site needs.
- Example songs in `check/` with numbers 1 to 7 are made up.

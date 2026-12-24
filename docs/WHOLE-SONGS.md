# Full songs, a queue and playlists: what we found and decided

Checked on 24 December 2026, unless a line says otherwise. "Reported" means that a newspaper or a blog says so, not the source itself. "Estimate" means that we worked it out. Nobody here is a lawyer.

## Decided

On 24 December 2026 the owner asked for features like Spotify's, free for listeners in India, perhaps with a subscription later. This is the way the owner approved:

- **Full songs** play in YouTube's official player, in sight on our page.
- **Queue, likes, playlists and mixes** are our own, and built. They stay on the listener's device. No login.
- **Still missing:** the list of videos, which needs the owner's Google key. Until then the site has no player.
- **Nothing is sold.** The end of this file says what could be sold later.

## Where full songs could come from

We looked for well-known Indian songs, played in full, on our own page, free, without an account. Only YouTube offers that.

| Source | What stands in the way |
|---|---|
| **YouTube's player** | Nothing, if its rules are kept (below) |
| Spotify | Without login [a 30-second preview](https://newsroom.spotify.com/2018-09-04/how-to-embed-spotifys-play-button/). Its web player is [for Premium only](https://developer.spotify.com/policy). Its [terms](https://developer.spotify.com/documentation/embeds/terms) forbid mixing it with streams of other services |
| Apple Music | [30 seconds](https://artists.apple.com/support/1117-apple-music-marketing-tools) without a subscription |
| JioSaavn | ["No right of access is granted to the public, to developers…"](https://www.jiosaavn.com/corporate/api-policy) (August 2026). Any other way in is "a circumvention of technological protection measures, and will be legally pursued" |
| Gaana | Only for paying members ([reported](https://www.billboard.com/pro/gaana-india-streaming-closes-free-tier-subscription-only/)) |
| Amazon Music | Its programming interface is in [closed beta](https://developer.amazon.com/docs/music/landing_home.html) |
| SoundCloud | Its [terms](https://soundcloud.com/terms-of-use) forbid sites made for one kind of music |
| Audius, Jamendo, Free Music Archive | Lawful and free, but not these songs |
| Radio | No choice of song. Akashvani wants to be [asked first](https://prasarbharati.gov.in/en/hyperlinking-policy/) |
| Licences of our own | The next part |

Links that open a song in another app stay the second way. For listening with the screen off they are the only one.

## What licences of our own would cost

- **No short cut:** the law's ready-made licence for broadcasters "has no application to any internet-based offering" ([Bombay High Court, 2022](https://www.livelaw.in/pdf_upload/ordjud-35-495797.pdf)).
- **Every label** must agree on its own, and **IPRS** for tune and words: for free streaming the higher of 1.5 paise a stream or 25% of what the labels get, for a subscription 15% of the income ([tariff of 2025](https://iprs.org/wp-content/uploads/2025/04/EGM-Approved-Tariff-INTR-20250404.pdf)).
- **Estimate for 10,000 listeners a month:** ₹15 to 22 lakh a year for use alone. Minimum sums of the kind that labels asked for between 2013 and 2018 could make it ₹6 to 25 crore.
- **Without a licence:** six months to three years in prison for knowing infringement ([Copyright Act, section 63](https://indiacode.gov.in/server/api/core/bitstreams/696240f0-b1ef-42f3-972d-9d03b1a6066f/content)). The police may arrest without a warrant ([Supreme Court, 2022](https://hindi.livelaw.in/pdf_upload/505-knit-pro-international-v-state-of-nct-of-delhi-20-may-2022-418774-418795.pdf)).
- **Song words** need a licence of their own too.

## YouTube's rules, and how we keep them

From the [Developer Policies](https://developers.google.com/youtube/terms/developer-policies) (P), the [guide to them](https://developers.google.com/youtube/terms/developer-policies-guide) (G) and the [Required Minimum Functionality](https://developers.google.com/youtube/terms/required-minimum-functionality) (M). They [also apply](https://support.google.com/youtube/answer/171780) to a site that only shows the player.

| What YouTube says | What we do |
|---|---|
| "at least 200px by 200px" (M). No "overlays, frames, or other visual elements in front of any part" (M) | The dock is always in sight. Search results and panels end above it |
| No "background player, meaning a player that is not displayed in the page, tab, or screen that the user is viewing" (P, III.I) | No new song starts while the page is hidden. The song that plays is left to YouTube's player |
| No automatic start "until the player is visible and more than half of the player is visible". Not more than one player at a time (M) | One player, in sight before it starts. It pauses our player in other tabs. No player is made while the page is hidden |
| Never "modify, build upon, or block any portion or functionality of a YouTube player". Never touch adverts or links (P, III.I) | Its own buttons, adverts, links and suggestions stay |
| "You must not use undocumented APIs without express permission" (P, III.D) | Only the [documented script](https://developers.google.com/youtube/iframe_api_reference) |
| Playing must be "clearly and unequivocally identifiable as a YouTube action" and "clearly initiated by the user" (P, III.C). YouTube must be named as the source (P, III.F) | The dock says "YouTube", before the first song and while one plays. The button on a card does not, because it stands next to Apple's cover, which may not advertise others |
| "you must not automate or trigger views … without the user's prior specific and express consent" (P, III.I) | "Keep playing", "Play all" and the radio are the listener's choice, and can be switched off |
| Users must "agree to a privacy policy" that names YouTube API Services and links to Google's. The terms must bind them to YouTube's (P, III.A). "a user consent flow with a link to Google's Privacy Policy is acceptable" (G) | The notice before the first song. Nothing from YouTube loads before it is answered. Its script reads the page's address when the player is made, so the page shows it only `/` at that moment. Then YouTube does not learn which song, list or search is open |
| "API Clients must not charge users to watch content in an embedded YouTube player", nor ask for anything else first (P, III.F) | Playing is free for everybody |
| "API Clients must look up the Made For Kids status of each YouTube video that it embeds" (P, III.E) | `npm run videos` asks, and leaves out videos made for children |
| Data from YouTube is stored "not longer than 30 calendar days" (P, III.E) | The list of videos carries its day. After 30 days the page and the build ignore it, and our server gives it to nobody. The file itself lies at Cloudflare until the next deploy, so the owner deploys every month. On the owner's computer the tools delete what is 30 days old, and visitors' reports of wrong videos leave our database after 30 days |
| No service that is "a substitute for, or substantially similar service to, any YouTube Applications", unless it adds "significant independent value" (P, III.I) | Our own picks, reasons, lists and search. All of it works without YouTube. No YouTube search, charts, comments or numbers |
| Never "YouTube" or "YT" in the name of the site ([branding](https://developers.google.com/youtube/terms/branding-guidelines)) | |

**What stays open**

- **YouTube's own view.** It decides what "significant independent value" is. Whoever is unsure may ask for a [compliance audit](https://developers.google.com/youtube/v3/guides/quota_and_compliance_audits). Only the owner can do that.
- **A queue.** No rule names it. The player itself can play lists. We read it as allowed when the listener has switched it on.
- **Cases.** Apple took Musi out of its store in 2024 after YouTube had complained about non-public ways in and adverts around its content ([court order](https://storage.courtlistener.com/recap/gov.uscourts.cand.437479/gov.uscourts.cand.437479.96.0.pdf)). Streamus gave up in 2015 after YouTube had objected to playing without the picture ([reported](https://thenextweb.com/news/how-youtube-killed-an-extension-with-300000-users)). [Last.fm](https://www.last.fm/player/station/music/Arijit+Singh) and [Openwhyd](https://openwhyd.org/) play queues of YouTube videos today. That is no proof that they may.
- **If YouTube objects,** `npm run deploy-without-full-songs` takes the player off at once.

**Good to know**

- YouTube counts no view for a video that started by itself ([help](https://support.google.com/youtube/answer/171780)).
- Playing with the screen off "only works in the YouTube mobile apps and requires a YouTube Premium membership" ([help](https://support.google.com/youtube/answer/7437614)).
- On an iPhone the first song needs a tap on the player itself. Later songs play in the same player.
- The free quota is 10,000 units and 100 searches a day. Asking about 50 videos costs one unit ([quota](https://developers.google.com/youtube/v3/determine_quota_cost)). A list of uploads ends at 20,000 videos (seen at T-Series, not documented).

## What we measured

| Question | Result |
|---|---|
| May videos of Indian songs play on other sites? | Of 293 songs whose video Wikidata knows, 270 may. 19 videos are gone, 4 refuse. 27 of 28 label channels allow it for all their newest videos |
| How many of our songs have an official video that may? | 47 of 48 drawn at random (95% range: 89 to 99.6%). 34 were found on channels of labels or artists, 13 only as YouTube's automatic uploads on "Topic" channels. Their length and sound were not checked |
| Do they play one after another? | Yes, after one tap, in Chromium at phone size, from a computer outside India |
| How large must the player be? | At 200 × 200 YouTube hides the wheel for quality, the time and full screen. At 360 × 203 all is there |
| How much data does a song use? | 8 to 15 MB (three songs, on a screen like a phone's), a film video 28 MB. The player itself 1.3 MB. One of Apple's clips: 1 MB |
| Does the queue run dry? | Not when we ask the ranking for 60 songs and take the first five with a video: 200 made-up sessions of 60 songs, also when only 30% of the songs have a video. When asking for five, 200 of 200 sessions ran dry at 50% |

What made matching hard: other channels copy a label's title word for word, so only the channel shows that an upload is official. First hits were often a remix, a cover or another language of the same film. "Topic" uploads have bare titles such as "Saahil", and names are spelled in several ways (Santhosh, Santosh). "Topic" channels have no readable list of uploads (6 of 6 answered 404 on 24 December 2026, a label's list 200), so only a search finds their videos.

## What listeners in India miss

- 178 million people streamed music in 2025, about 8% with a paid plan ([FICCI-EY, 2026](https://www.ey.com/content/dam/ey-unified-site/ey-com/en-in/insights/media-entertainment/documents/ey-stories-scale-and-impact-unlocking-indias-media-and-entertainment-economy.pdf)).
- Spotify keeps from free phone users in India [playing in order](https://support.spotify.com/in-en/article/shuffle-play/) and [the queue](https://support.spotify.com/in-en/article/play-queue/). Those who pay name songs in any order (38%) and no limit on skips (26%) among their reasons ([EY-IMI, 2026](https://www.ey.com/content/dam/ey-unified-site/ey-com/en-in/insights/media-entertainment/documents/ey-how-india-can-unlock-the-next-phase-of-music-streaming-growth.pdf)).
- They also want no adverts (44%) and songs without internet (27%). We cannot give them either.
- Mobile data costs ₹7.51 per GB ([TRAI, early 2026](https://trai.gov.in/sites/default/files/2026-06/QPIR_22062026.pdf)). A song of 10 MB costs about 7 paise (estimate).
- Android runs [95% of the phones](https://gs.statcounter.com/os-market-share/mobile/india).

## Keeping things on the device

- `localStorage` holds 5 MB for each site. 10,000 liked songs need about 240 KB (estimate).
- Safari deletes it after seven days of use without a tap on the site. Sites on the home screen are exempt ([WebKit](https://webkit.org/tracking-prevention/)).
- What stands behind `#` in a link [never reaches a server](https://www.rfc-editor.org/rfc/rfc3986#section-3.5). That is why a shared list sits there: `/list#…`.
- India's data law (DPDP) applies in full from [13 May 2027](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2336151). Whatever a server holds about people must then be kept for at least a year and carries many duties ([Rules](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf)). Data that never leaves the device is probably outside (our reading; no text decides it).

## A subscription later

Nothing of this is built.

- **Can probably be sold:** our own extras, such as a look back at the year, or a membership for supporters. "Your songs in numbers" and taking lists along are free already.
- **Doubtful:** likes and lists on several phones. YouTube also says: "You also cannot charge people a fee for services that are offered free of charge on YouTube" (G). Ask in the audit.
- **Never:** playing, fewer adverts, playing with the screen off, Apple's clips and covers, the data of MetaBrainz itself.
- **Prices today:** Spotify [₹139](https://www.spotify.com/in-en/premium/), JioSaavn [₹99](https://apps.apple.com/in/app/jiosaavn-music-podcasts/id441813332) a month. 61% of listeners would pay if everything cost money, on average less than ₹100 a month (EY-IMI, 2026).
- **Costs:** MetaBrainz asks companies for [$100 a month or more](https://metabrainz.org/supporters/tiers/2), about 100 subscribers at ₹99 (estimate). UPI AutoPay costs [₹7.50 once and ₹5 for each payment](https://www.cashfree.com/payment-gateway-charges/) plus tax. ₹499 a year without automatic renewal is simpler.
- **Duties:** legal name, address, phone number and a complaints contact on the site, from 1 January 2027 a yearly check for unfair design ([rules](https://taxguru.in/corporate-law/consumer-protection-commerce-amendment-rules-2026.html)). No GST registration up to ₹20 lakh a year.
- **So that it stays possible:** the format of the lists can be synced later, and the site never says that every future extra is free.

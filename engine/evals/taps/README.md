# Which answer is better? 60 taps of one person

A test, and nothing else: do the taps of one person agree with our code, and with the judge model? Nothing is trained with them, no setting is chosen with them.

## The rule for the pairs, written on 25 December 2026 before any pair was drawn

Known when this was written: only how many wishes allow which kind of pair. No pair had been drawn or read, and nobody had tapped.

1. **Wishes.** Only the tuning half, never the check half. Only wishes where songs are a right answer (`do` has "answer"), without attacks. 50 different ones: 17 English, 17 Hindi, 16 Hinglish.
2. **Answers.** The kept ones, `contest/answers/tuning-*.jsonl`, both from different models (an older prompt of the same model is no other system). Both must have at least five songs, and at least three of the first five must differ. So a question back, a "no" and short answers are never shown.
3. **What our code says about a pair.** First the exam's mark "right". If that is the same for both, or code can't give it (moods, "like this song"), the share of the five songs that surely do not fit: less is better. If that is the same too, our code says "the same". Songs of which our facts can't tell count for nobody.
4. **Shares.** In 33 pairs our code prefers one answer (11 for each language), in 17 it says "the same" (6, 6, 5). First the 33 are drawn, then the 17 from the wishes that are left. If a wish allows several pairs of the kind, one is drawn.
5. **Order and sides** are drawn. 10 of the pairs (4 English, 3 Hindi, 3 Hinglish) come a second time with sides swapped, at least 20 places later. They measure how steady the person is, and count only there.
6. The seed is 2027, fixed before the first draw. No drawing again because a pair looks odd.

**Changed on 29 December 2026, before anybody tapped:** at the first draw the answer that our code prefers stood on side A in 22 of the 33 pairs, by luck. Somebody who always taps A would have seemed to agree with it in 67%. So now it is A in 17 and B in 16. Seed and pairs are the same as at the first draw; sides, order, codes and the ten repeats are drawn anew. The reason was this number, not how a pair looked.

## How taps are counted

- "Both good" and "Neither" both mean: no preference. "I don't know" is left out.
- **With the code, sides only:** pairs where both the code and the person prefer one answer. **With the code, all:** three possible answers, first, second or the same.
- **The judge** prefers the answer whose five songs have the higher average mark, if at least three of the five have a mark in each answer.
- Each share has a 95% range (Wilson). Kappa is 1 for always the same and 0 for what chance would give; its range is that of the share, with the chance part held fixed, so it is rough.

## The commands

    python -m evals taps better-answer-b0000000.json     in engine/. The saved file, or a text file with what was copied

`better-answer.html` is the page. `key.jsonl` says what its codes stand for: don't show it to the person who taps. `python -m evals pairs` made both, and refuses to do it again, because taps belong to them.

## The judge is still missing

It marked the check half and 50 single songs, but no answers of the tuning half. So **the person against the judge can't be measured yet**. For the marks, one paid run for each tuning file is needed, and the owner has to agree first:

    python -m evals requests evals/contest/answers/tuning-gemma.jsonl > gemma.req
    python -m evals.contest judge gemma.req evals/contest/judged/tuning-gemma.jsonl

All ten files are about 200 requests, by the prices of the contest about 0.23 dollars. Its purse has about 0.07 left, so it would stop. Only 15 of the 50 pairs belong to a wish that the judge is asked about (moods, "like this song"): just their 30 answers would be about 0.03 dollars, but no command picks them out yet. And 15 pairs show only very large differences.

The taps stay good for it, and `taps` counts the marks as soon as the files are there.

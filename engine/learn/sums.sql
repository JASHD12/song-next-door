-- What leaves the database for a learning step: sums, without hours and without anything about a page load. docs/ML-PLAN.md, 9.4 and 9.5.
-- tools/votes.ts and engine/learn/votes.py fill in the names in brackets, with whole numbers and checked version names only.
WITH in_hours AS (
  SELECT id, hour, part, from_id, to_id, card, arm, chance, step, liked, row_number() OVER (PARTITION BY from_id, to_id, hour ORDER BY id) AS in_hour
  FROM tries
  WHERE version IN ([versions]) AND hour NOT IN ([waves])
), in_days AS (
  SELECT *, row_number() OVER (PARTITION BY from_id, to_id, hour / 24 ORDER BY id) AS in_day FROM in_hours WHERE in_hour <= [hourly]
)
SELECT part, from_id, to_id, card, arm, chance, step, sum(liked) AS likes, count(*) AS votes
FROM in_days WHERE in_day <= [daily]
GROUP BY part, from_id, to_id, card, arm, chance, step
ORDER BY part, from_id, to_id, card, arm, chance, step

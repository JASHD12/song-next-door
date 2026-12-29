-- For learning from likes and skips, which is switched off: docs/ML-PLAN.md, section 9. Nothing writes here while LEARN is "off".
-- 0005 and 0006 belong to other work that is not on this branch.
-- "IF NOT EXISTS", because the owner may paste this into Cloudflare's console before or after the code is online.
CREATE TABLE IF NOT EXISTS tries (
  id INTEGER PRIMARY KEY,
  hour INTEGER NOT NULL,                                               -- hours since 1970
  part INTEGER NOT NULL CHECK (part BETWEEN 0 AND 63),                 -- group of the page load, which many others share. Never its number
  from_id INTEGER NOT NULL,                                            -- song on screen (Apple song number)
  to_id INTEGER NOT NULL,                                              -- song on the card
  card INTEGER NOT NULL CHECK (card BETWEEN 2 AND 5),                  -- place on the page
  arm TEXT NOT NULL CHECK (arm IN ('draw', 'today', 'new')),   -- who chose it
  chance INTEGER NOT NULL CHECK (chance BETWEEN 1 AND 1000),           -- how likely it was to stand there, in thousandths
  step INTEGER NOT NULL,                                               -- the learned version in use, 0 for none
  version TEXT NOT NULL,                                               -- data version the page used
  liked INTEGER NOT NULL CHECK (liked IN (0, 1))                       -- 1 for a like, 0 for a skip
);

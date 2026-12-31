-- Strategy hiring in India, 2026. Runs on strategy_hiring.db (SQLite).
-- roles: every role tracked. postings: the subset whose full description was readable.

-- name: totals
-- How much data is this?
SELECT COUNT(*) AS roles,
       COUNT(DISTINCT r.employer) AS employers,
       COUNT(p.role_id) AS postings_read,
       COUNT(DISTINCT CASE WHEN p.role_id IS NOT NULL THEN r.employer END) AS employers_read
FROM roles r LEFT JOIN postings p USING (role_id)
WHERE r.country = 'India';

-- name: skill_demand
-- What share of postings ask for each skill? The second share gives every employer equal weight,
-- so the three largest consulting firms cannot decide the ranking on their own.
WITH base AS (
  SELECT p.role_id, r.employer FROM postings p JOIN roles r USING (role_id) WHERE r.country = 'India'
), grid AS (
  SELECT b.employer, s.skill, s.skill_group, ps.role_id IS NOT NULL AS asked
  FROM base b CROSS JOIN skills s
  LEFT JOIN posting_skills ps ON ps.role_id = b.role_id AND ps.skill = s.skill
), per_employer AS (
  SELECT employer, skill, AVG(asked) AS share FROM grid GROUP BY employer, skill
)
SELECT g.skill, g.skill_group, SUM(g.asked) AS postings,
       ROUND(100.0 * AVG(g.asked), 1) AS pct,
       (SELECT ROUND(100.0 * AVG(share), 1) FROM per_employer e WHERE e.skill = g.skill) AS pct_equal_weight
FROM grid g GROUP BY g.skill, g.skill_group ORDER BY pct DESC, g.skill;

-- name: skill_by_sector
-- Does the ask change with the type of employer?
WITH n AS (
  SELECT r.sector, COUNT(*) AS total FROM postings JOIN roles r USING (role_id) WHERE r.country = 'India' GROUP BY r.sector
)
SELECT r.sector, n.total AS postings_read, ps.skill, COUNT(*) AS postings, ROUND(100.0 * COUNT(*) / n.total, 1) AS pct
FROM posting_skills ps JOIN roles r USING (role_id) JOIN n USING (sector)
WHERE r.country = 'India' GROUP BY r.sector, n.total, ps.skill ORDER BY r.sector, pct DESC;

-- name: ai_by_role
-- Which kinds of role mention AI?
SELECT r.theme, COUNT(*) AS postings_read, SUM(ps.role_id IS NOT NULL) AS mention_ai, ROUND(100.0 * AVG(ps.role_id IS NOT NULL), 1) AS pct
FROM postings p JOIN roles r USING (role_id)
LEFT JOIN posting_skills ps ON ps.role_id = p.role_id AND ps.skill = 'AI (any mention)'
WHERE r.country = 'India' GROUP BY r.theme ORDER BY pct DESC;

-- name: cities
-- Where are the roles? A role open in several cities counts once in each.
SELECT c.city, COUNT(*) AS roles,
       ROUND(100.0 * COUNT(*) / (SELECT COUNT(DISTINCT role_id) FROM role_cities JOIN roles USING (role_id) WHERE country = 'India'), 1) AS pct
FROM role_cities c JOIN roles r USING (role_id) WHERE r.country = 'India' GROUP BY c.city ORDER BY roles DESC;

-- name: experience
-- How many years do postings ask for? First figure stated in each posting.
SELECT CASE WHEN min_years < 5 THEN 'Under 5' WHEN min_years < 8 THEN '5 to 7' WHEN min_years < 11 THEN '8 to 10' ELSE '11 or more' END AS band,
       COUNT(*) AS postings, ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS pct
FROM postings JOIN roles r USING (role_id) WHERE r.country = 'India' AND min_years IS NOT NULL
GROUP BY band ORDER BY MIN(min_years);

"""Step 3. Run analysis.sql and write the dashboard as one self-contained page.
Usage: python 3_build_dashboard.py"""
import sqlite3, re, json, os
here = os.path.dirname(os.path.abspath(__file__)); up = os.path.dirname(here)
db = sqlite3.connect(os.path.join(up, "strategy_hiring.db")); db.row_factory = sqlite3.Row
src = open(os.path.join(up, "analysis.sql"), encoding="utf-8").read()
q, sql = {}, []
for name, body in re.findall(r"-- name: (\w+)\n(.*?;)\s*(?=\n-- name|\Z)", src, re.S):
    q[name] = [dict(r) for r in db.execute(body)]
    sql.append({"title": re.match(r"-- (.*?[?.])(\s|$)", body).group(1), "sql": body})
skills = [tuple(r) for r in db.execute("SELECT skill, skill_group FROM skills")]
ix = {s[0]: i for i, s in enumerate(skills)}
roles = []
for r in db.execute("""SELECT r.*, p.role_id AS was_read,
       (SELECT GROUP_CONCAT(city, ', ') FROM role_cities c WHERE c.role_id = r.role_id) AS cities,
       (SELECT GROUP_CONCAT(skill, '|') FROM posting_skills s WHERE s.role_id = r.role_id) AS sk
     FROM roles r LEFT JOIN postings p USING (role_id) WHERE country = 'India' ORDER BY was_read IS NULL, first_seen DESC, employer"""):
    d = dict(t=r["title"], e=r["employer"], s=r["sector"], h=r["theme"], c=r["cities"] or "", u=r["url"])
    if r["was_read"]: d["k"] = [ix[s] for s in (r["sk"] or "").split("|") if s]
    roles.append(d)
t = q["totals"][0]; pct = {r["skill"]: r["pct"] for r in q["skill_demand"]}
big3 = db.execute("SELECT COUNT(*) FROM postings JOIN roles USING(role_id) WHERE country='India' AND employer IN ('Accenture','Deloitte','EY')").fetchone()[0]
ai, sq = pct["AI (any mention)"], pct["SQL"]
ab = {r["theme"]: r["pct"] for r in q["ai_by_role"]}
cnt = {r['theme']: f"{r['mention_ai']} of {r['postings_read']}" for r in q['ai_by_role']}
assert 30 <= ai <= 36 and sq < 6, "headline no longer matches the data"
assert 1.7 <= ab["Strategy & chief of staff"] / ab["People & HR"] <= 2.4 and min(ab, key=ab.get) == "People & HR", "section title no longer matches the data"
assert [r["skill"] for r in q["skill_demand"]][:2] == ["Data analysis & analytics", "Working with senior leaders"], "top-two claim no longer matches"
page = open(os.path.join(here, "template.html"), encoding="utf-8").read()
for k, v in dict(HEADLINE="One in three strategy job ads in India mentions AI. One in twenty mentions SQL.", READ=t["postings_read"], EREAD=t["employers_read"],
                 ROLES=t["roles"], EMP=t["employers"], AI=round(ai), SQL=round(sq), GEN=round(pct["Generative or agentic AI"]), BIG3=big3, ST=cnt['Strategy & chief of staff'], HR=cnt['People & HR'],
                 DATA=json.dumps(dict(roles=roles, skills=skills, q=q, sql=sql), ensure_ascii=False).replace("</", "<\\/")).items():
    page = page.replace(f"__{k}__", str(v))
open(os.path.join(up, "index.html"), "w", encoding="utf-8").write(page)
print(t, "AI", ai, "SQL", sq, "big3", big3, ab, q["experience"], q["skill_demand"][:4])

"""Step 2. Turn tracked roles and raw postings into a small SQLite database.
Usage: python 2_build_database.py <tracker.json> <raw_folder> <out.db>
Only derived facts are stored (skills found, years asked, word count), never posting text."""
import sys, json, re, glob, sqlite3, os, collections

EMPLOYER = [(r"^accenture","Accenture"),(r"^deloitte","Deloitte"),(r"^ey\b","EY"),(r"^pwc","PwC"),(r"^kpmg","KPMG"),
  (r"^amazon|^aws","Amazon"),(r"^google","Google"),(r"^bcg|^boston consulting","BCG"),(r"^bain","Bain"),(r"^mckinsey","McKinsey"),
  (r"^jp ?morgan","JPMorgan Chase"),(r"^citi","Citi"),(r"^bnp","BNP Paribas"),(r"^salesforce","Salesforce"),(r"^mufg","MUFG"),
  (r"^standard chartered","Standard Chartered"),(r"^goldman","Goldman Sachs"),(r"^microsoft","Microsoft"),(r"^deutsche","Deutsche Bank"),
  (r"^hsbc","HSBC"),(r"^wells","Wells Fargo"),(r"^barclays","Barclays"),(r"^ibm","IBM"),(r"^american express|^amex","American Express"),(r"^mastercard","Mastercard"),(r"^visa","Visa")]
def employer(f):
    for rx, n in EMPLOYER:
        if re.search(rx, f, re.I): return n
    return re.sub(r"\s*\((via |Talent500|Canada|India).*?\)", "", f).strip()

CONSULTING = {"Accenture","Deloitte","EY","PwC","KPMG","BCG","Bain","McKinsey","Alvarez & Marsal","ZS","Capgemini","NTT Data"}
SECTOR = {"consulting":"Consulting","banking":"Banking & payments","tech":"Big tech","gcc":"Capability centres"}
TECH = {"Amazon","Google","Microsoft","Salesforce","Adobe","IBM","LinkedIn","SAP","Uber","Atlassian","Intuit"}
def sector(name, raw):
    if name in CONSULTING: return "Consulting"
    if name in TECH: return "Big tech"
    if raw == "canadian-bridge": return "Banking & payments" if re.search(r"bank|rbc|bmo|cibc|td\b|citi|hsbc|express|card|morgan|fis|fiserv", name, re.I) else "Other"
    return SECTOR.get(raw, "Other")

CITY = [("Bengaluru",r"bengaluru|bangalore|karnataka"),("Mumbai",r"mumbai|powai"),("Delhi NCR",r"gurgaon|gurugram|noida|new delhi|delhi|haryana|\bncr\b"),
        ("Hyderabad",r"hyderabad|telangana"),("Pune",r"\bpune\b"),("Chennai",r"chennai|tamil"),("Kolkata",r"kolkata"),("Toronto",r"toronto|mississauga"),
        ("Other Canada",r"montreal|vancouver|calgary|ottawa")]
def cities(t): return [c for c, rx in CITY if re.search(rx, t, re.I)]

THEME = [("People & HR",r"\bhr\b|human (capital|resource)|people|talent|workforce|\bhcm?\b|hrt|reward|culture|learning|employee|organi[sz]ation|change m|darwinbox|successfactors|workday|\bes\b"),
         ("Strategy & chief of staff",r"strateg|chief of staff|\bcos\b|\bcoo\b|corporate dev|ceo advis|planning|insight"),
         ("Transformation & programmes",r"transform|program|project|pmo|change|delivery|operational excellence|process"),]
def theme(t):
    for n, rx in THEME:
        if re.search(rx, t, re.I): return n
    return "Business management & other"

# (skill, group, pattern). Patterns were checked by hand on sampled sentences.
SKILLS = [
 ("AI (any mention)","AI",r"\bA\.?I\b|\bartificial intelligence\b|\bmachine learning\b|\bLLMs?\b|(?i:gen ?ai\b|\bagentic\b|copilot|chatgpt)"),
 ("Generative or agentic AI","AI",r"(?i:generative (ai|artificial)|gen[ -]?ai\b|agentic|\bLLMs?\b|copilot|chatgpt|prompt engineering|\bai[ -]agents?\b)"),
 ("Automation","AI",r"(?i:\bautomat(ion|e|ed|ing)\b|\bRPA\b)"),
 ("Data analysis & analytics","Data",r"(?i:data[ -](analy|driven|insight|interpret)|analy[sz](e|ing) (complex |large |business )?data|\banalytics\b|quantitative)"),
 ("Dashboards & reporting","Data",r"(?i:dashboards?|\bMIS\b|scorecards?|management report|business report|data visuali[sz]ation)"),
 ("Power BI or Tableau","Data",r"(?i:power ?bi\b|tableau)"),
 ("SQL","Data",r"\bSQL\b"),
 ("Python or R","Data",r"\bPython\b|\bR\b(?=\s*(,|/|and|or)\s*(SQL|Python|SAS))"),
 ("Excel","Data",r"\bExcel\b(?! (in|at)\b)"),
 ("PowerPoint & presentations","Storytelling",r"(?i:power ?point|\bpresentations?\b|\bdecks?\b|storytelling|\bPPT\b)"),
 ("Working with senior leaders","Storytelling",r"(?i:(senior|executive)[ -](leader|stakeholder|management|audience|level)|c-?suite|\bCXOs?\b|board[ -](level|material|paper|pack))"),
 ("Market research & benchmarking","Strategy",r"(?i:market (research|analysis|intelligence|trend|scan)|benchmark|competit(ive|or) (analysis|intelligence|landscape)|industry (trend|research))"),
 ("Business case or financial modelling","Strategy",r"(?i:business cases?|financial (model|analysis|planning)|\bROI\b|cost[- ]benefit|\bP&L\b|valuation)"),
 ("Operating model & org design","Strategy",r"(?i:operating[ -]models?|organi[sz]ation(al)?[ -](design|structure)|\bTOM\b)"),
 ("Process improvement","Delivery",r"(?i:process (improvement|re-?design|re-?engineering|excellence|mapping|optimi[sz]ation|simplification)|six sigma|\blean\b)"),
 ("Programme management","Delivery",r"(?i:(program(me)?|project)[ -](management|manager|delivery|governance)|\bPMO\b|\bPMP\b)"),
 ("Change management","Delivery",r"(?i:change[ -]management|change (adoption|strategy|enablement))"),
 ("Agile methods","Delivery",r"(?i:\bscrum\b|\bagile\b (?=method|project|product|deliver|certif|framework|ways|practi|transform|coach|development|tool))"),
]
YEARS = re.compile(r"(\d{1,2})\s*(?:\+|plus)?\s*(?:(?:-|–|to)\s*\d{1,2}\s*\+?)?\s*(?:years?|yrs?)\b(?=[^.]{0,80}(experience|exp\b|background|consult))", re.I)

# company self-description, not a requirement of the role
ABOUT = re.compile(r"(?i)client-focused|capabilities spanning|global (professional services|management consult|leader in)|better working world|we (deliver|combine|serve|embrace|partner with clients)|about (accenture|deloitte|ey|us)\b|fortune|our (purpose|vision|services|people make)|services leverage|is (a|one of the) (leading|global|largest|world)|agile in an ever|help(s|ing)? (our )?clients (across|navigate)|cookies?\b|equal opportunit|guidance on ai|\bcandidates?\b.{0,80}\bai\b|\bai\b.{0,80}\bcandidates?\b|human screening|ai tools may support|interview tips|using ai$|has long been part|sounds like a challenge|as an employee|use guidelines|interviews are designed|some assessments|when and how to use|careers in ai|powered by ai and driven")
def toks(t): return set(re.findall(r"[a-z]{4,}", t.lower()))
def is_posting(r, title, copies):
    t = r["text"]
    if not 700 <= len(t) <= 40000 or not re.search(r"responsib|you will|you.ll|qualif|requirement|skills", t, re.I) or "xperience" not in t: return False
    if "google.com" in r["url"]: return False   # these pages carry text from other jobs in a side list
    if r["how"] == "page":                      # whole page fetched: make sure it is this job, not a search page
        T = toks(title)
        if copies > 2 or (T and len(T & toks(t)) / len(T) < .6): return False
    return True
def sentences(t):
    t = re.sub(r"<[^>]+>", " ", t)
    return [s.strip() for s in re.split(r"(?<=[.;!?])\s+|\s[•·●▪]\s*|\s\*\s", t) if s.strip()]

def main(tracker, raw, out):
    jobs = json.load(open(tracker, encoding="utf-8"))["jobs"]
    recs = {r["id"]: r for r in (json.load(open(f, encoding="utf-8")) for f in glob.glob(raw + "/*.json"))}
    copies = collections.Counter(r["text"] for r in recs.values())
    keep = {j["id"]: sentences(recs[j["id"]]["text"]) for j in jobs if j["id"] in recs and is_posting(recs[j["id"]], j["title"], copies[recs[j["id"]]["text"]])}
    # company boilerplate: a sentence in at least 4 postings and 40% of that employer's postings
    per, tot = collections.Counter(), collections.Counter()
    for j in jobs:
        if j["id"] in keep:
            e = employer(j["firm"]); tot[e] += 1
            for s in set(keep[j["id"]]): per[e, s] += 1
    if os.path.exists(out): os.remove(out)
    db = sqlite3.connect(out)
    db.executescript("""
      CREATE TABLE roles(role_id INTEGER PRIMARY KEY, employer TEXT, sector TEXT, country TEXT, title TEXT, theme TEXT, first_seen TEXT, url TEXT);
      CREATE TABLE role_cities(role_id INT, city TEXT);
      CREATE TABLE postings(role_id INT PRIMARY KEY, words INT, min_years INT);
      CREATE TABLE skills(skill TEXT PRIMARY KEY, skill_group TEXT);
      CREATE TABLE posting_skills(role_id INT, skill TEXT, PRIMARY KEY(role_id, skill));""")
    db.executemany("INSERT INTO skills VALUES(?,?)", [(s, g) for s, g, _ in SKILLS])
    seen_text, seen_role, audit = collections.defaultdict(list), set(), []
    n = 0
    for j in jobs:
        e = employer(j["firm"]); key = (e, re.sub(r"\W+", " ", j["title"].lower()).strip(), j.get("url") or j["id"])
        if key in seen_role: continue
        seen_role.add(key); n += 1
        body = [s for s in keep.get(j["id"], []) if not ABOUT.search(s) and not (per[e, s] >= 4 and per[e, s] / tot[e] >= .4)]
        text = " ".join(body)
        cs = cities(" ".join([j["title"], j.get("note") or "", j.get("url") or ""])) or cities(text[:1500])
        ca = "Canada" if (j["sector"] == "canadian-bridge" or "(Canada)" in j["firm"] or (cs and all(c in ("Toronto","Other Canada") for c in cs))) else "India"
        cs = [c for c in cs if (c in ("Toronto","Other Canada")) == (ca == "Canada")]
        db.execute("INSERT INTO roles VALUES(?,?,?,?,?,?,?,?)", (n, e, sector(e, j["sector"]), ca, j["title"], theme(j["title"]), j.get("first_seen"), j.get("url")))
        db.executemany("INSERT INTO role_cities VALUES(?,?)", [(n, c) for c in cs])
        words = set(re.findall(r"[a-z]{3,}", text.lower()))
        # the same ad is often reposted per city: keep one when 90% of the vocabulary matches
        if len(text) < 500 or any(len(words & w) / len(words | w) > .9 for w in seen_text[e]): continue
        seen_text[e].append(words)
        yrs = [int(m.group(1)) for m in YEARS.finditer(text) if 1 <= int(m.group(1)) <= 20]
        db.execute("INSERT INTO postings VALUES(?,?,?)", (n, len(text.split()), yrs[0] if yrs else None))
        for s, g, rx in SKILLS:
            m = re.search(rx, text)
            if m:
                db.execute("INSERT INTO posting_skills VALUES(?,?)", (n, s))
                audit.append((s, e, text[max(0, m.start()-70):m.end()+70]))
    db.commit()
    json.dump(audit, open(os.path.join(raw, "..", "audit.json"), "w", encoding="utf-8"))
    print({t: db.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in ("roles","postings","posting_skills")})

if __name__ == "__main__": main(*sys.argv[1:4])

"""Builds the test set: 4 source excerpts (word for word) and 4 briefs with an answer key.
Usage: python build_test_set.py <folder with downloaded page text> <output cases.js>
In each brief, [[number|label]] marks a number and its correct answer:
S supported, N wrong number, M wrong meaning, F not found. "MN" means either label is fair."""
import sys, json, re, pathlib
dl, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
here = pathlib.Path(__file__).parent

SOURCES = {
 "banking": ("Federal Reserve, Supervision and Regulation Report, June 2026", "https://www.federalreserve.gov/publications/2026-june-supervision-and-regulation-report-report-banking-system-conditions.htm", "sr.txt",
   ["The vast majority of banking", "The tangible common equity", "Deposits at commercial banks", "Loan balances continued", "While loan growth remained", "Return on average assets and", "Large banks reported strong", "The aggregate CET1 capital ratio", "8. This section is based"]),
 "census": ("US Census Bureau, AI Use at U.S. Businesses, May 2026", "https://www.census.gov/library/stories/2026/05/ai-use-businesses.html", "census.txt",
   ["Use of artificial intelligence (AI)", "Whether the business", "The BTOS data (December 2025 to May 2026) show that overall AI usage hovered between 17% and 20% \u2014 and that between 20% and 23% of businesses expected to be using it in the next six months (F", "For example, 37%", "Between December 2025", "As of May 3, 2026, the AI", "The expected usage rates", "In comparison, businesses", "On November 17, 2025"]),
 "shed_ai": ("Federal Reserve, Economic Well-Being of U.S. Households in 2025, May 2026 (AI section)", "https://www.federalreserve.gov/publications/2026-economic-well-being-of-us-households-in-2025-employment-and-job-quality.htm", "fed.txt",
   ["One-in-four workers", "Generative AI has begun", "Saving time was the most", "There are large differences", "Workers' levels of autonomy", "People with higher levels of education also"]),
 "feds_note": ("Federal Reserve, Monitoring AI Adoption in the U.S. Economy, April 2026", "https://www.federalreserve.gov/econres/notes/feds-notes/monitoring-ai-adoption-in-the-u-s-economy-20260403.html", "note.txt",
   ["This note uses three", "Figure 2 (left panel)", "While the firm-level BTOS", "The SBU estimates"]),
 "shed_work": ("Federal Reserve, Economic Well-Being of U.S. Households in 2025, May 2026 (jobs section)", "https://www.federalreserve.gov/publications/2026-economic-well-being-of-us-households-in-2025-employment-and-job-quality.htm", "fed.txt",
   ["Just over three-fourths", "Raises and promotions also", "Yet, softening was", "Another indication of", "One reason why hiring", "Working from home (or", "People who completed more", "Despite their higher rates", "In addition to working from home"]),
}
BRIEFS = [
 ("Bank resilience", ["banking"], """US banks entered 2026 in sound condition. More than [[99 percent|S]] were well capitalized at the end of 2025, and common equity tier 1 ratios stood at about [[13 percent|S]] for large and small banks alike.
Unrealized losses on available-for-sale securities fell to [[$98 million|N]], less than [[one-third|S]] of the 2022 peak. Deposits reached a record [[$19.5 trillion|S]] by February 2026.
Lending kept growing: loan balances ended 2025 up [[6.5 percent|N]] on the year. The total delinquency rate edged down to [[1.6 percent|M]], about [[half|S]] the long-run average of [[3 percent|S]].
Return on equity across all US banks rose to [[14 percent|M]] in the first quarter of 2026. Banks also cut technology spending by [[4 percent|F]]."""),
 ("AI use by companies", ["census"], """Between [[17%|S]] and [[20%|S]] of US businesses used AI from December 2025 to May 2026. Finance and insurance is ahead at [[33.9%|S]], about [[14 percentage points|S]] above the national rate of [[19.8%|S]]. The information sector leads with [[37.9%|N]].
Finance expects more: roughly [[39%|S]] of its firms plan to use AI within six months. Retail trails, with about [[17%|MN]] of businesses using AI today.
Size matters. Among firms with at least [[250|S]] employees, [[37%|S]] use AI. For firms with [[100|S]] to [[249|S]] employees the rate is [[23%|N]]. AI use also rose clearly among firms with fewer than [[20|M]] employees.
Adopters report average operating savings of [[12%|F]]. The Census Bureau now measures AI use across [[15|S]] business functions."""),
 ("AI use by employees", ["shed_ai", "feds_note"], """[[One in four|S]] US workers used generative AI at work in the prior month. Of those users, [[81 percent|S]] say it saves them time. Some [[52 percent|M]] of all workers say it improves the quality of their work.
Education drives use: [[43 percent|S]] of workers with a graduate degree use it, more than [[four times|S]] the [[10 percent|S]] of those with a high school degree or less. Employees with high control over their tasks also use it more, at [[30 percent|S]] against [[25 percent|MN]] for those with less control.
Other surveys differ. One puts work-related use at about [[41 percent|S]] of the workforce. Another shows that [[78 percent|M]] of US firms have adopted AI, while Census data put firm adoption at about [[18 percent|S]] at the end of 2025.
On the older Census question, adoption grew by [[68 percentage points|MN]] in the year to September. Generative AI has already reduced job postings by [[7 percent|F]]."""),
 ("Workforce and flexibility", ["shed_work"], """Home working has settled. In 2025, [[39 percent|S]] of workers worked from home at least some of the time: [[17 percent|S]] entirely and [[23 percent|S]] partly. Among workers with a bachelor's degree or more, the share working from home at least some of the time fell by [[5 percent|MN]].
Education still shapes access. Some [[23 percent|S]] of graduates worked entirely from home, against [[10 percent|S]] of those with a high school degree or less.
The job market softened. [[Half|S]] of workers received a raise or promotion, [[3 percentage points|S]] fewer than in 2022. Layoffs reached [[7 percent|S]] of adults, up from [[5 percent|N]] in 2024. Voluntary departures climbed to [[8 percent|M]] of adults.
Of the people who changed jobs in 2025, [[72 percent|MN]] said the new job was better. Schedules set by the employer's needs affected [[16 percent|S]] of workers. Employers plan to cut office space by [[11 percent|F]]."""),
 # Added after the first test runs, to be harder: subtler errors, two sources. The instructions to Claude were not changed.
 ("Harder brief: banks and AI", ["banking", "feds_note"], """Nearly [[99 percent|M]] of US banks were well capitalized at the end of 2025. Unrealized losses on available-for-sale securities were still more than [[one-third|M]] of their 2022 peak. Loan balances ended the year [[5.6 percent|S]] higher than a year earlier, and deposits stood at [[$19.5 trillion|M]] at the end of 2025.
Across the industry, return on equity was about [[1.1 percent|MN]] and return on average assets about [[11.2 percent|MN]] at the end of 2025. Among a sample of [[24|S]] large banks, return on equity rose by [[two percentage points|S]] to [[14 percent|S]] in the first quarter of 2026, with a common equity tier 1 ratio of [[12 percent|S]].
On AI, one survey of business leaders estimates that [[78 percent|S]] of the labor force works at firms that have adopted it. It also finds that [[54 percent|M]] of workers use large language models themselves.
Work-related use of generative AI grew by [[9.7 percentage points|S]] in the year to November 2025. Use outside work reached about [[50 percent|S]] of the population, up [[26 percentage points|MN]] in a year. More than [[20 percent|S]] of firms expect to use AI in the first half of 2026. At the beginning of 2025, around [[9 percent|M]] were using it."""),
]
src = {}
for key,(name,url,f,starts) in SOURCES.items():
    lines = (dl/f).read_text(encoding="utf-8").split("\n"); paras=[]
    for s in starts:
        hits=[l.strip() for l in lines if l.strip().startswith(s)]
        assert hits, (key,s)
        paras += hits if s=="Whether the business" else hits[:1]
    text="\n\n".join(paras); src[key]={"name":name,"url":url,"text":text}
    (here/"sources"/f"{key}.txt").write_text(f"{name}\n{url}\nRetrieved 2026-12-25. Excerpt, word for word.\n\n{text}\n",encoding="utf-8")
cases=[]
for title,keys,marked in BRIEFS:
    text="";labels=[];pos=0
    for m in re.finditer(r"\[\[(.+?)\|(\w+)\]\]",marked):
        text+=marked[pos:m.start()]; labels.append({"at":len(text),"text":m[1],"label":m[2]}); text+=m[1]; pos=m.end()
    text+=marked[pos:]; cases.append({"title":title,"brief":text,"sources":[src[k] for k in keys],"labels":labels})
out.write_text("window.CASES = "+json.dumps(cases,ensure_ascii=False,indent=1)+";\n",encoding="utf-8")
n=[l["label"] for c in cases for l in c["labels"]]
print(len(n),"numbers;",n.count("S"),"correct;",len(n)-n.count("S"),"planted errors", {k:n.count(k) for k in set(n)})
for k,v in src.items(): print(k,len(v["text"].split()),"words")

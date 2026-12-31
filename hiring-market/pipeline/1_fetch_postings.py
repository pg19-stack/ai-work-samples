"""Step 1. Read the public job posting behind each tracked role.
Usage: python 1_fetch_postings.py <tracker.json> <raw_folder>
Raw text stays in raw_folder and is never published. One request at a time per site."""
import sys, json, re, html, os, gzip, time, hashlib, collections
import urllib.request, urllib.error
from urllib.parse import urlparse
from concurrent.futures import ThreadPoolExecutor

SKIP = {"www.linkedin.com", "atoz.amazon"}          # login-walled or not for automated reading
UA = {"User-Agent": "Mozilla/5.0 (compatible; job-market-study)", "Accept-Language": "en"}

def get(url, accept="text/html"):
    req = urllib.request.Request(url, headers={**UA, "Accept": accept})
    with urllib.request.urlopen(req, timeout=25) as r:
        body = r.read()
        if body[:2] == b"\x1f\x8b": body = gzip.decompress(body)   # some sites always send gzip
        return r.geturl(), body.decode("utf-8", "replace")

def clean(s):
    s = html.unescape(s) if "&lt;" in s else s
    s = re.sub(r"(?s)<(script|style|nav|header|footer)\b.*?</\1>", " ", s)
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"\s+", " ", html.unescape(html.unescape(s))).strip()

def walk(o):
    if isinstance(o, dict):
        if o.get("@type") == "JobPosting": yield o
        for v in o.values(): yield from walk(v)
    elif isinstance(o, list):
        for v in o: yield from walk(v)

def posting(url):
    p = urlparse(url); host = p.netloc
    if "myworkdayjobs.com" in host:
        parts = [x for x in p.path.split("/") if x and not re.fullmatch(r"[a-z]{2}-[A-Z]{2}", x)]
        api = f"https://{host}/wday/cxs/{host.split('.')[0]}/{parts[0]}/{'/'.join(parts[1:])}"
        return clean(json.loads(get(api, "application/json")[1])["jobPostingInfo"]["jobDescription"]), "workday"
    final, page = get(url)
    for m in re.findall(r'(?s)<script[^>]*application/ld\+json[^>]*>(.*?)</script>', page):
        try: found = list(walk(json.loads(m, strict=False)))
        except ValueError: continue
        for j in found:
            t = clean(j.get("description") or "")
            if len(t) > 400: return t, "json-ld"
    m = re.search(r'(?s)<span[^>]*class="jobdescription"[^>]*>(.*?)</div>', page)
    if m and len(clean(m.group(1))) > 400: return clean(m.group(1)), "successfactors"
    return clean(page), "page"

def main(tracker, raw):
    jobs = json.load(open(tracker, encoding="utf-8"))["jobs"]
    by_host = collections.defaultdict(list)
    for j in jobs:
        if j.get("url") and urlparse(j["url"]).netloc not in SKIP: by_host[urlparse(j["url"]).netloc].append(j)
    def run(items):
        for j in items:
            f = os.path.join(raw, hashlib.md5(j["id"].encode()).hexdigest() + ".json")
            if os.path.exists(f): continue
            try: text, how = posting(j["url"]); rec = dict(id=j["id"], url=j["url"], how=how, text=text)
            except urllib.error.HTTPError as e: rec = dict(id=j["id"], url=j["url"], how=f"http {e.code}", text="")
            except Exception as e: rec = dict(id=j["id"], url=j["url"], how=f"error {type(e).__name__}", text="")
            json.dump(rec, open(f, "w", encoding="utf-8")); time.sleep(0.5)
    with ThreadPoolExecutor(20) as ex: list(ex.map(run, by_host.values()))

if __name__ == "__main__": main(*sys.argv[1:3])

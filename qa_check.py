#!/usr/bin/env python3
"""Meal Planner QA gate: syntax, i18n leftovers, structure. Run before push."""
import pathlib, re, subprocess, sys
BASE=pathlib.Path(__file__).resolve().parent
s=(BASE/'index.html').read_text(encoding='utf-8')
scripts=re.findall(r'<script>(.*?)</script>',s,re.S)
open('/tmp/qa-app.js','w').write(scripts[-1])
r=subprocess.run(['node','--check','/tmp/qa-app.js'],capture_output=True,text=True)
print('syntax:', 'OK' if r.returncode==0 else r.stderr)
fails=[]
# LANG must be defined before MEALS/CATS/DAYS
if not (s.find('var LANG') < s.find('var CATS')): fails.append('LANG defined after CATS')
if 'id="lang-toggle"' not in s: fails.append('missing lang toggle button')
# recipes count + steps/storage coverage
ids=re.findall(r'\{id:"([^"]+)"',s)
print('recipes:',len(ids))
for rid in ids:
    seg=s[s.find(f'id:"{rid}"'):s.find(f'id:"{rid}"')+900]
    if 'steps:' not in seg: fails.append(f'{rid} missing steps')
# Greek strings in toast/dynamic that lack LANG guard on same line
for i,line in enumerate(s.splitlines(),1):
    if 'toast("' in line and re.search(r'[Α-Ωα-ω]',line) and 'LANG' not in line:
        fails.append(f'line {i} Greek toast without EN: {line.strip()[:80]}')
for i,line in enumerate(s.splitlines(),1):
    if 'Άτομο' in line and 'LANG' not in line: fails.append(f'line {i} Greek household label')

# Recipe-step dynamic strings must be LANG-guarded (deck/grid render after applyLang)
for i,line in enumerate(s.splitlines(),1):
    if any(k in line for k in ('data-vote=','data-grid-like','data-grid-dislike','progress-text\").textContent','liked-text\").textContent','tag time')) and re.search(r'[Α-Ωα-ω]',line) and 'LANG' not in line:
        fails.append(f'line {i} Greek recipe-step dynamic string without EN: {line.strip()[:80]}')

# planText copy must be LANG-guarded (EN copy was Greek: labels/ingredients/steps)
in_plan=False
for i,line in enumerate(s.splitlines(),1):
    if line.startswith('function planText()'): in_plan=True
    elif in_plan and line.startswith('/* ================= Step 4'): in_plan=False
    if in_plan and re.search(r'[Α-Ωα-ω]',line) and 'LANG' not in line and 'en?' not in line and 'en ?' not in line and '(en?' not in line and 'en&&' not in line and 'en ?' not in line and 'var en' not in line:
        # lines with en ternary already contain both languages; flag only unguarded
        if 'en' not in line:
            fails.append(f'line {i} Greek planText string without EN guard: {line.strip()[:80]}')
if 'ingName(ing[0])' not in s: fails.append('planText ingredients not via ingName')
if 'EN_STEPS[r.id]' not in s: fails.append('planText steps not via EN_STEPS')


# EN dictionary coverage: every recipe/ingredient must have EN entry (copy leak guard)
import json as _json
for _var in ('EN_NAMES','EN_STEPS'):
    _m=re.search(r'var '+_var+r'\s*=\s*(\{.*?\});',s,re.S)
    _d=_json.loads(_m.group(1)) if _m else {}
    for _rid in ids:
        if _rid not in _d: fails.append(f'{_rid} missing {_var}')
_m=re.search(r'var EN_ING = (\{.*?\});',s,re.S)
_en_ing=_json.loads(_m.group(1)) if _m else {}
for _name in sorted(set(re.findall(r'\["([^"]+)",\d+,"(?:g|τεμ\.)"',s))):
    if _name not in _en_ing and re.search(r'[Α-Ωα-ω]',_name):
        fails.append(f'ingredient missing EN_ING: {_name}')


# Test mode must guard every metrics send (owner testing polluted prod numbers)
for _marker in ('!TEST_MODE && !sessionStorage.getItem("gmp-plan-counted")',
                'TEST: signup simulated', 'TEST: feedback simulated',
                'test-mode-banner', 'Θες το πλάνο στο email σου;'):
    if _marker not in s: fails.append(f'test-mode guard missing: {_marker}')
if s.count('fetch("/api/feedback"') != 3: fails.append('unexpected /api/feedback call count (new unguarded send?)')

# Staging isolation: preview hosts are always test mode in the client, and
# the feedback function refuses production KV writes/reads off `main`.
for _marker in ('PREVIEW_HOST', 'endsWith(".greekprep.pages.dev")',
                'TEST_MODE = PREVIEW_HOST ||'):
    if _marker not in s: fails.append(f'preview-host guard missing: {_marker}')
_fb = (BASE/'functions/api/feedback.js').read_text(encoding='utf-8')
for _marker in ('CF_PAGES_BRANCH', 'branch !== "main"', 'stored: false',
                'isPreview(context)'):
    if _marker not in _fb: fails.append(f'feedback preview guard missing: {_marker}')


# Variety guards: same-day/consecutive violations + saved-plan version (30/12 regression)
for _marker in ('PLAN_VERSION = 2','planVersion:PLAN_VERSION','d.planVersion!==PLAN_VERSION','function varietySafe'):
    if _marker not in s: fails.append(f'variety guard missing: {_marker}')

if 'retailers.slice(0,4)' in s: fails.append('retailer list truncated to top-4 (AB hidden)')
# Cold-origin comparison regression (30/12): sequential gentle fetching,
# backoff retries, stale cache, loading coverage, shared KV price cache.
for _marker in ('gmp-pk-cache-v2','attempt(keys, 0)','jobCost[b]-jobCost[a]',
                'retryDelays = [10000, 25000, 45000]','pkCacheGet(k,true)',
                'clientLoading','cacheEntries','if (PREVIEW_HOST || !sharedCacheUploads.length)'):
    if _marker not in s: fails.append(f'price-coverage guard missing: {_marker}')
if 'runPass(keys,2)' in s: fails.append('client price burst concurrency-2 returned (rate-limit regression)')
_prices = (BASE/'functions/api/prices.js').read_text(encoding='utf-8')
for _marker in ('pkcache:v1:','validateCacheEntry','pkCacheGet(kv','expirationTtl: 86400'):
    if _marker not in _prices: fails.append(f'shared price cache guard missing: {_marker}')

# Email gate reframing (30/12): full list visible, email as favor, no lock.
for _bad in ('blur(6px)','shop-gate','Ξεκλείδωσε τη λίστα'):
    if _bad in s: fails.append(f'email lock returned: {_bad}')
for _marker in ('Η λίστα είναι ήδη πλήρης εδώ','υπενθύμιση Κυριακής','Want the plan in your inbox?','Sunday reminder'):
    if _marker not in s: fails.append(f'email favor copy missing: {_marker}')

print('FAILS:' if fails else 'QA PASS')
for f in fails: print(' -',f)
sys.exit(1 if fails else 0)

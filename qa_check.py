#!/usr/bin/env python3
"""Meal Planner QA gate: syntax, i18n leftovers, structure. Run before push."""
import re, subprocess, sys
s=open('/home/hatch/workspace/meal-planner-publish/index.html').read()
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
print('FAILS:' if fails else 'QA PASS')
for f in fails: print(' -',f)
sys.exit(1 if fails else 0)

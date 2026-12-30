"""Builds app/src/main/assets/www/index.html: joins the four source files into one script
and swaps it into the existing page (the CSS and markup live in index.html itself).
Run from anywhere:  python3 web-src/assemble.py"""
import os,json
here=os.path.dirname(os.path.abspath(__file__))
p=os.path.join(here,'..','app','src','main','assets','www','index.html')
s=open(p,encoding='utf-8').read()
i=s.rfind('<script>');j=s.rfind('</script>')
kb=[]
for f in ['training_a','training_b','nutrition']:
    for d in json.load(open(os.path.join(here,'kb',f+'.json'),encoding='utf-8')):
        kb.append({'id':d['id'],'title':d['title'],'tags':d.get('tags',[]),'text':d['text'],'src':d.get('src','')})
open(os.path.join(here,'kb.js'),'w',encoding='utf-8').write('const KB='+json.dumps(kb,ensure_ascii=False,separators=(',',':'))+';\n')
js="\n(function(){\n'use strict';\n"+"\n".join(open(os.path.join(here,f),encoding='utf-8').read() for f in ['core.js','lib.js','slides.js','ui.js','kb.js','coach.js','coachui.js','app.js'])+"\n})();\n"
open(p,'w',encoding='utf-8').write(s[:i]+'<script>'+js+s[j:])
print('assembled',p)

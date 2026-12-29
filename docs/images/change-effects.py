from html import escape as e
W=1800
def wrap(t,n):
    out=['']
    for w in t.split():
        if len(out[-1])+len(w)+1>n and out[-1]: out.append(w)
        else: out[-1]=(out[-1]+' '+w).strip()
    return out

SPEED={
 "now":("Instantly","#2E7D5B","#E5F2EC"),
 "15":("Within 15 sec","#2F5D8A","#E6EEF6"),
 "30":("Within 30 sec","#2F5D8A","#E6EEF6"),
 "5m":("Up to 5 min","#B7791F","#FBF0DC"),
 "dns":("Minutes to 48 h","#B42318","#FBE9E7"),
}
WHERE={"web":("WEBSITE","#C48C1F"),"admin":("ADMIN","#161618"),"wa":("WHATSAPP","#1F7A4D")}

groups=[
 ("Products and prices",[
   ("Publish or unpublish a product","Owner · Central Admin",[("web","Product appears or disappears for every branch")],"15"),
   ("Change the main price","Owner · Central Admin",[("web","New price at every branch without its own price")],"15"),
   ("Set a branch price","Owner · Central Admin",[("web","Only that branch shows the new price")],"15"),
   ("Hide a product at one branch","Owner · Central Admin",[("web","Hidden only when that branch is selected")],"15"),
 ]),
 ("Stock",[
   ("Add, reduce or correct stock","Owner · Central Admin · Branch Manager",[("admin","Dashboard, stock overview and history update"),("web","In stock / Limited / Out of stock for that branch")],"15"),
   ("Approve a stock transfer","Owner · Central Admin",[("admin","Stock leaves one branch, arrives at the other"),("web","Both branches show their new stock")],"15"),
 ]),
 ("Business and branches",[
   ("Logo, colours, show prices or stock","Owner · Central Admin",[("web","Header, colours and every product page")],"30"),
   ("Branch address, phone or WhatsApp","Owner · Central Admin",[("web","Branch details at the top of the website"),("wa","New enquiries go to the new number")],"30"),
   ("Categories and catalogues","Owner · Central Admin",[("web","Menu, catalogue pages and shared catalogue links")],"30"),
   ("Product fields and options","Owner · Central Admin",[("admin","Product form and Excel columns"),("web","Specifications on the product page")],"30"),
 ]),
 ("Team and access",[
   ("Give or remove staff access","Owner",[("admin","Checked on their very next click, no re-login needed")],"now"),
 ]),
 ("Website address and plan",[
   ("Connect your own domain","Owner",[("web","Site opens on yourbrand.com after DNS is verified")],"dns"),
   ("Change plan or its limits","Super Admin",[("admin","New limits apply to the next action")],"now"),
   ("Change plan prices","Super Admin",[("web","Pricing page on the JewelleryHub site")],"5m"),
 ]),
 ("Retailer sends an enquiry",[
   ("Retailer presses \u201cSend on WhatsApp\u201d","Retailer on the website",[("wa","Chat opens with the selected branch, message filled in"),("admin","Saved in Enquiries as \u201cNew\u201d for that branch")],"now"),
 ]),
]

L=60; CW=560; AR=70; EW=760; PW=W-120-CW-AR-EW-30
EX=L+CW+AR; PX=EX+EW+30
rowH=lambda eff: 96 if len(eff)==1 else 128
H=150+40+110+sum(52+sum(rowH(r[2])+14 for r in rows) for _,rows in groups)+230

o=[];a=o.append
a(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Poppins, Segoe UI, Arial, sans-serif">')
a('''<defs>
<marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#C48C1F"/></marker>
<filter id="sh" x="-5%" y="-5%" width="110%" height="125%"><feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#161618" flood-opacity="0.08"/></filter>
</defs>''')
a(f'<rect width="{W}" height="{H}" fill="#FAF9F8"/>')
a(f'<rect x="0" y="0" width="{W}" height="150" fill="#161618"/>')
a('<text x="60" y="70" font-family="Cormorant Garamond, Georgia, serif" font-weight="600" font-size="47" fill="#FAF9F8">What changes where, and how fast</text>')
a('<text x="60" y="108" font-size="19" fill="#D6D6DA">When you change something in the admin panel, this is where it shows up and how soon.</text>')
a('<text x="60" y="134" font-size="15" fill="#D9B25A">Everything is saved once in the JewelleryHub server, then read by the website, the admin and WhatsApp.</text>')

y=180
flow=[("1  You change it","Admin panel"),("2  It is saved","JewelleryHub server and database"),("3  It shows up","Website · Admin · WhatsApp")]
fw=(W-120-2*60)//3
for i,(t,d) in enumerate(flow):
    fx=L+i*(fw+60)
    a(f'<g filter="url(#sh)"><rect x="{fx}" y="{y}" width="{fw}" height="84" rx="16" fill="#FFFFFF" stroke="#E4E4E4"/></g>')
    a(f'<rect x="{fx}" y="{y}" width="8" height="84" rx="4" fill="#C48C1F"/>')
    a(f'<text x="{fx+30}" y="{y+36}" font-size="20" font-weight="600" fill="#161618">{e(t)}</text>')
    a(f'<text x="{fx+30}" y="{y+64}" font-size="16" fill="#6F6F79">{e(d)}</text>')
    if i<2:
        a(f'<line x1="{fx+fw+8}" y1="{y+42}" x2="{fx+fw+52}" y2="{y+42}" stroke="#C48C1F" stroke-width="3" marker-end="url(#ar)"/>')
y+=84+40

a(f'<text x="{L}" y="{y}" font-size="13" fill="#76767F" letter-spacing="2.5">YOU CHANGE THIS</text>')
a(f'<text x="{EX}" y="{y}" font-size="13" fill="#76767F" letter-spacing="2.5">WHERE IT SHOWS UP</text>')
a(f'<text x="{PX}" y="{y}" font-size="13" fill="#76767F" letter-spacing="2.5">HOW FAST</text>')
y+=26

for gt,rows in groups:
    a(f'<text x="{L}" y="{y+26}" font-size="15" font-weight="700" fill="#C48C1F" letter-spacing="2.5">{e(gt.upper())}</text>')
    a(f'<line x1="{L+len(gt)*11.5+30}" y1="{y+21}" x2="{W-60}" y2="{y+21}" stroke="#E4E4E4" stroke-width="1.5"/>')
    y+=52
    for t,who,eff,sp in rows:
        h=rowH(eff)
        a(f'<g filter="url(#sh)"><rect x="{L}" y="{y}" width="{CW}" height="{h}" rx="14" fill="#FFFFFF" stroke="#E4E4E4"/></g>')
        a(f'<rect x="{L}" y="{y}" width="6" height="{h}" rx="3" fill="#161618"/>')
        a(f'<text x="{L+28}" y="{y+h/2-6}" font-size="19" font-weight="600" fill="#161618">{e(t)}</text>')
        a(f'<text x="{L+28}" y="{y+h/2+20}" font-size="14.5" fill="#76767F">Who: {e(who)}</text>')
        a(f'<line x1="{L+CW+10}" y1="{y+h/2}" x2="{EX-12}" y2="{y+h/2}" stroke="#C48C1F" stroke-width="2.5" marker-end="url(#ar)"/>')
        a(f'<g filter="url(#sh)"><rect x="{EX}" y="{y}" width="{EW}" height="{h}" rx="14" fill="#FFFFFF" stroke="#E4E4E4"/></g>')
        ly=y+(h-len(eff)*34)/2+22
        for k,(wk,txt) in enumerate(eff):
            lab,col=WHERE[wk]
            bw=len(lab)*10.2+22
            yy=ly+k*34
            a(f'<rect x="{EX+22}" y="{yy-17}" width="{bw}" height="26" rx="13" fill="{col}"/>')
            a(f'<text x="{EX+22+bw/2}" y="{yy+1}" text-anchor="middle" font-size="12" font-weight="700" fill="#FFFFFF" letter-spacing="1">{lab}</text>')
            a(f'<text x="{EX+22+bw+16}" y="{yy+2}" font-size="16.5" fill="#161618">{e(txt)}</text>')
        lab,fg,bg=SPEED[sp]
        a(f'<rect x="{PX}" y="{y+h/2-24}" width="{PW}" height="48" rx="24" fill="{bg}" stroke="{fg}" stroke-opacity="0.35"/>')
        a(f'<circle cx="{PX+26}" cy="{y+h/2}" r="7" fill="{fg}"/>')
        a(f'<text x="{PX+44}" y="{y+h/2+6}" font-size="17" font-weight="700" fill="{fg}">{e(lab)}</text>')
        y+=h+14

y+=16
a(f'<text x="60" y="{y+6}" font-size="14" fill="#C48C1F" letter-spacing="3">GOOD TO KNOW</text>')
tips=[("Page already open?","Customers see the change when they refresh or open the next page."),
      ("Only Published shows","Draft and deactivated products never appear on the website."),
      ("Each branch is separate","A branch price, hide or stock change affects only that branch."),
      ("Enquiry list is safe","A retailer's saved list stays in their browser while you edit.")]
tw=(W-120-3*24)//4
for i,(t,d) in enumerate(tips):
    tx=60+i*(tw+24)
    a(f'<g filter="url(#sh)"><rect x="{tx}" y="{y+22}" width="{tw}" height="120" rx="14" fill="#FFFFFF" stroke="#E4E4E4"/></g>')
    a(f'<rect x="{tx}" y="{y+22}" width="{tw}" height="6" rx="3" fill="#D9B25A"/>')
    a(f'<text x="{tx+22}" y="{y+62}" font-size="18" font-weight="600" fill="#161618">{e(t)}</text>')
    for k,line in enumerate(wrap(d,40)):
        a(f'<text x="{tx+22}" y="{y+90+k*21}" font-size="15" fill="#6F6F79">{e(line)}</text>')
a('</svg>')
open('change-effects.svg','w',encoding='utf-8').write('\n'.join(o))
print('height', H, 'content bottom', y+142)

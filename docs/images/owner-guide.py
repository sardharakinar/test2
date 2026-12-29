from html import escape as e
W,H=1800,1180
def wrap(t,n):
    out=['']
    for w in t.split():
        if len(out[-1])+len(w)+1>n and out[-1]: out.append(w)
        else: out[-1]=(out[-1]+' '+w).strip()
    return out
o=[];a=o.append
a(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Poppins, Segoe UI, Arial, sans-serif">')
a('''<defs>
<marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#B9B9C0"/></marker>
<filter id="sh" x="-5%" y="-5%" width="110%" height="125%"><feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#161618" flood-opacity="0.08"/></filter>
</defs>''')
a(f'<rect width="{W}" height="{H}" fill="#FAF9F8"/>')
a(f'<rect x="0" y="0" width="{W}" height="150" fill="#161618"/>')
a('<text x="60" y="70" font-family="Cormorant Garamond, Georgia, serif" font-weight="600" font-size="47" fill="#FAF9F8">Owner guide — using your admin panel</text>')
a('<text x="60" y="108" font-size="19" fill="#D6D6DA">For the business owner: set up once, add products, run your branches every day and share catalogues with retailers.</text>')
a('<text x="60" y="134" font-size="15" fill="#D9B25A">Sign in at the admin panel with your email and password</text>')

lanes=[
 ("First day setup","Do this once",[
   ("Business settings","Logo, colours, WhatsApp number, show prices and stock"),
   ("Add branches","Address, phone, WhatsApp and opening hours for each"),
   ("Categories & fields","Rings, Bangles… and your fields: metal, purity, weight"),
   ("Add your team","Managers and staff, each linked to a branch"),
   ("Your website","Add your own address, e.g. goldjewelry.com")]),
 ("Add your products","Your central catalogue",[
   ("New product","Code, name, price and your product fields"),
   ("Photos and video","Upload pictures; the first one is the cover"),
   ("Sizes and options","Size, purity, length — each with its own price"),
   ("Stock per branch","Quantity for each branch; branch price if different"),
   ("Publish","Now customers can see it on your website")]),
 ("Every day","Keep things moving",[
   ("Dashboard","New enquiries, low stock and branch stock at a glance"),
   ("Enquiries","Open, call back, mark Contacted or Converted"),
   ("Update stock","Add new pieces, reduce sold ones, correct counts"),
   ("Move stock","Send pieces from one branch to another"),
   ("Approve requests","Approve or reject what branches ask for")]),
 ("Sell more","Reach more retailers",[
   ("Create catalogue","Pick products for a collection, add a cover"),
   ("Share on WhatsApp","Send the catalogue link to retailers"),
   ("PDF catalogue","Download and send a ready-made PDF"),
   ("Reuse old ones","Duplicate last season's catalogue and edit"),
   ("Reports","Branch-wise and total stock and enquiries")]),
]
x0=60; labW=300; gap=20; step=20; n=5
chipW=(W-120-labW-gap-(n-1)*step)//n; chipH=132
y=180; laneH=chipH+36
cols=["#C48C1F","#C48C1F","#C48C1F","#C48C1F"]
for li,(title,sub,steps) in enumerate(lanes):
    a(f'<rect x="{x0}" y="{y}" width="{W-120}" height="{laneH}" rx="20" fill="{"#F5F5F6" if li%2==0 else "#FAF9F8"}"/>')
    a(f'<g filter="url(#sh)"><rect x="{x0+16}" y="{y+18}" width="{labW-16}" height="{chipH}" rx="16" fill="#FFFFFF" stroke="#E4E4E4"/></g>')
    a(f'<rect x="{x0+16}" y="{y+18}" width="8" height="{chipH}" rx="4" fill="#C48C1F"/>')
    tl=wrap(title,18)
    for k,line in enumerate(tl):
        a(f'<text x="{x0+42}" y="{y+(70 if len(tl)==1 else 58)+k*27}" font-family="Cormorant Garamond, Georgia, serif" font-weight="600" font-size="27" fill="#161618">{e(line)}</text>')
    a(f'<text x="{x0+42}" y="{y+(100 if len(tl)==1 else 120)}" font-size="15" fill="#6F6F79">{e(sub)}</text>')
    cx=x0+labW+gap
    for si,(t,d) in enumerate(steps):
        a(f'<g filter="url(#sh)"><rect x="{cx}" y="{y+18}" width="{chipW}" height="{chipH}" rx="14" fill="#FFFFFF" stroke="#E4E4E4"/></g>')
        a(f'<circle cx="{cx+28}" cy="{y+50}" r="15" fill="#161618"/><text x="{cx+28}" y="{y+55}" text-anchor="middle" font-size="14" font-weight="700" fill="#D9B25A">{si+1}</text>')
        a(f'<text x="{cx+52}" y="{y+56}" font-size="18" font-weight="600" fill="#161618">{e(t)}</text>')
        for k,line in enumerate(wrap(d,25)):
            a(f'<text x="{cx+20}" y="{y+90+k*20}" font-size="15" fill="#6F6F79">{e(line)}</text>')
        if si<len(steps)-1:
            a(f'<line x1="{cx+chipW+3}" y1="{y+18+chipH/2}" x2="{cx+chipW+step-3}" y2="{y+18+chipH/2}" stroke="#B9B9C0" stroke-width="2" marker-end="url(#ar)"/>')
        cx+=chipW+step
    y+=laneH+16

ty=y+8
a(f'<text x="60" y="{ty+6}" font-size="14" fill="#C48C1F" letter-spacing="3">GOOD TO KNOW</text>')
tips=[("Draft or Published","Only Published products show on your website"),
      ("Each branch is separate","Own stock, own price, own WhatsApp — customers pick the branch"),
      ("You control your team","Give or remove access any time in Staff"),
      ("Plan limits","If you reach a limit you see a message — nothing is deleted")]
tw=(W-120-3*24)//4
for i,(t,d) in enumerate(tips):
    tx=60+i*(tw+24)
    a(f'<g filter="url(#sh)"><rect x="{tx}" y="{ty+22}" width="{tw}" height="104" rx="14" fill="#FFFFFF" stroke="#E4E4E4"/></g>')
    a(f'<rect x="{tx}" y="{ty+22}" width="{tw}" height="6" rx="3" fill="#D9B25A"/>')
    a(f'<text x="{tx+22}" y="{ty+62}" font-size="18" font-weight="600" fill="#161618">{e(t)}</text>')
    for k,line in enumerate(wrap(d,42)):
        a(f'<text x="{tx+22}" y="{ty+88+k*20}" font-size="15" fill="#6F6F79">{e(line)}</text>')

dy=ty+150
a(f'<rect x="60" y="{dy}" width="{W-120}" height="70" rx="16" fill="#F5EDDC" stroke="#D9B25A"/>')
a(f'<text x="90" y="{dy+43}" font-size="17" font-weight="600" fill="#8C6210">Menu:</text>')
items=["Dashboard","Products","Categories","Product fields","Catalogues","Inventory","Branches","Enquiries","Reports","Staff","Domains","Settings","Subscription","Activity log"]
try:
    import os
    from PIL import ImageFont
    _f=ImageFont.truetype(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','tools','guide-pdf','fonts','Poppins-Regular.ttf'),15)
    tw=lambda t:_f.getlength(t)
except Exception:
    tw=lambda t:len(t)*8.4
widths=[tw(it) for it in items]
gap=(W-60-30-170-sum(14+w for w in widths))/(len(items)-1)
cx=170
for it,w in zip(items,widths):
    a(f'<circle cx="{cx}" cy="{dy+37}" r="5" fill="#C48C1F"/><text x="{cx+14}" y="{dy+43}" font-size="15" fill="#161618">{e(it)}</text>')
    cx+=14+w+gap
a('</svg>')
open('owner-guide.svg','w',encoding='utf-8').write('\n'.join(o))
print('bottom', dy+70)

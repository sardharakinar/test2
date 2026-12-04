from html import escape as e
W,H=1800,1180
def wrap(t,n):
    out=['']
    for w in t.split():
        if len(out[-1])+len(w)+1>n and out[-1]: out.append(w)
        else: out[-1]=(out[-1]+' '+w).strip()
    return out
o=[];a=o.append
a(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Segoe UI, Inter, Arial, sans-serif">')
a('''<defs>
<marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#C2B49A"/></marker>
<filter id="sh" x="-5%" y="-5%" width="110%" height="125%"><feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#1F1D1A" flood-opacity="0.08"/></filter>
</defs>''')
a(f'<rect width="{W}" height="{H}" fill="#FAF7F2"/>')
a(f'<rect x="0" y="0" width="{W}" height="150" fill="#1F1D1A"/>')
a('<text x="60" y="70" font-family="Georgia, serif" font-size="42" fill="#FAF7F2">Branch guide — for managers and staff</text>')
a('<text x="60" y="108" font-size="19" fill="#D8D0C1">How to run your branch every day: check enquiries, keep stock correct, share stock with other branches and serve customers.</text>')
a('<text x="60" y="134" font-size="15" fill="#D9B25A">Sign in at the admin panel → choose “Wholesaler” · you only ever see your own branch</text>')

lanes=[
 ("Start your day","Your branch at a glance",[
   ("Sign in","Choose Wholesaler; you see only your own branch"),
   ("Dashboard","Your branch's enquiries, stock and alerts"),
   ("New enquiries","Who asked, for which pieces and sizes"),
   ("Low stock","Pieces that are running out at your branch"),
   ("Pending requests","Stock requests waiting for an answer")]),
 ("Look after stock","Keep counts correct",[
   ("Find a product","Inventory: search by name, code or size"),
   ("Add new pieces","When new stock reaches your branch"),
   ("Reduce sold pieces","After a sale, so the website stays correct"),
   ("Correct a count","After a physical stock check"),
   ("See history","Every change: who, when and why")]),
 ("Stock from other branches","Share stock between showrooms",[
   ("Ask for stock","Choose the branch, pieces and quantity"),
   ("Wait for approval","The sending branch approves or rejects"),
   ("Stock arrives","Both branches' counts update automatically"),
   ("Approve requests","When another branch asks yours to send"),
   ("Reject if needed","Add a short note explaining why")]),
 ("Serve customers","Turn enquiries into sales",[
   ("Read the enquiry","Products, codes, sizes and quantities"),
   ("Reply on WhatsApp","One tap opens a chat with the customer"),
   ("Update status","Contacted, In progress, Converted, Closed"),
   ("Share a catalogue","Send a collection link to a retailer"),
   ("Branch price","Set your branch's own price if needed")]),
]
x0=60; labW=300; gap=20; step=20; n=5
chipW=(W-120-labW-gap-(n-1)*step)//n; chipH=132
y=180; laneH=chipH+36
cols=["#A67C2E","#A67C2E","#A67C2E","#A67C2E"]
for li,(title,sub,steps) in enumerate(lanes):
    a(f'<rect x="{x0}" y="{y}" width="{W-120}" height="{laneH}" rx="20" fill="{"#F4EFE6" if li%2==0 else "#F8F3EA"}"/>')
    a(f'<g filter="url(#sh)"><rect x="{x0+16}" y="{y+18}" width="{labW-16}" height="{chipH}" rx="16" fill="#FFFFFF" stroke="#E7DFD1"/></g>')
    a(f'<rect x="{x0+16}" y="{y+18}" width="8" height="{chipH}" rx="4" fill="#A67C2E"/>')
    tl=wrap(title,18)
    for k,line in enumerate(tl):
        a(f'<text x="{x0+42}" y="{y+(70 if len(tl)==1 else 58)+k*27}" font-family="Georgia, serif" font-size="24" fill="#1F1D1A">{e(line)}</text>')
    a(f'<text x="{x0+42}" y="{y+(100 if len(tl)==1 else 120)}" font-size="15" fill="#6B645A">{e(sub)}</text>')
    cx=x0+labW+gap
    for si,(t,d) in enumerate(steps):
        a(f'<g filter="url(#sh)"><rect x="{cx}" y="{y+18}" width="{chipW}" height="{chipH}" rx="14" fill="#FFFFFF" stroke="#E7DFD1"/></g>')
        a(f'<circle cx="{cx+28}" cy="{y+50}" r="15" fill="#1F1D1A"/><text x="{cx+28}" y="{y+55}" text-anchor="middle" font-size="14" font-weight="700" fill="#D9B25A">{si+1}</text>')
        a(f'<text x="{cx+52}" y="{y+56}" font-size="18" font-weight="600" fill="#1F1D1A">{e(t)}</text>')
        for k,line in enumerate(wrap(d,30)):
            a(f'<text x="{cx+20}" y="{y+90+k*20}" font-size="15" fill="#6B645A">{e(line)}</text>')
        if si<len(steps)-1:
            a(f'<line x1="{cx+chipW+3}" y1="{y+18+chipH/2}" x2="{cx+chipW+step-3}" y2="{y+18+chipH/2}" stroke="#C2B49A" stroke-width="2" marker-end="url(#ar)"/>')
        cx+=chipW+step
    y+=laneH+16

ty=y+8
a(f'<text x="60" y="{ty+6}" font-size="14" fill="#A67C2E" letter-spacing="3">GOOD TO KNOW</text>')
tips=[("Only your branch","Other branches' stock, enquiries and staff stay hidden"),
      ("Keep stock up to date","The website shows customers your branch's real stock"),
      ("Every change is recorded","Stock history shows who changed what, and when"),
      ("Need more access?","Ask your owner — they can give or remove it any time")]
tw=(W-120-3*24)//4
for i,(t,d) in enumerate(tips):
    tx=60+i*(tw+24)
    a(f'<g filter="url(#sh)"><rect x="{tx}" y="{ty+22}" width="{tw}" height="104" rx="14" fill="#FFFFFF" stroke="#E7DFD1"/></g>')
    a(f'<rect x="{tx}" y="{ty+22}" width="{tw}" height="6" rx="3" fill="#D9B25A"/>')
    a(f'<text x="{tx+22}" y="{ty+62}" font-size="18" font-weight="600" fill="#1F1D1A">{e(t)}</text>')
    for k,line in enumerate(wrap(d,46)):
        a(f'<text x="{tx+22}" y="{ty+88+k*20}" font-size="15" fill="#6B645A">{e(line)}</text>')

dy=ty+150
a(f'<rect x="60" y="{dy}" width="{W-120}" height="70" rx="16" fill="#F5EDDC" stroke="#D9B25A"/>')
a(f'<text x="90" y="{dy+43}" font-size="17" font-weight="600" fill="#8A6422">Who can do what:</text>')
items=["Branch manager: everything on this page, for their branch","Branch staff: view stock, products and enquiries — the rest only if the owner allows"]
cx=290
for it in items:
    a(f'<circle cx="{cx}" cy="{dy+37}" r="5" fill="#A67C2E"/><text x="{cx+14}" y="{dy+43}" font-size="16" fill="#1F1D1A">{e(it)}</text>')
    cx+=14+len(it)*8.6+44
a('</svg>')
open('branch-guide.svg','w',encoding='utf-8').write('\n'.join(o))
print('bottom', dy+70)

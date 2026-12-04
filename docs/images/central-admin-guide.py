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
a('<text x="60" y="70" font-family="Georgia, serif" font-size="42" fill="#FAF7F2">Central Admin guide — running all branches</text>')
a('<text x="60" y="108" font-size="19" fill="#D8D0C1">For the person who runs the business with the owner: products, prices, stock and enquiries across every branch.</text>')
a('<text x="60" y="134" font-size="15" fill="#D9B25A">Sign in at the admin panel → choose “Wholesaler” · you see all branches</text>')

lanes=[
 ("See the whole business","All branches together",[
   ("Sign in","Choose Wholesaler; you see every branch"),
   ("Dashboard","Enquiries, stock and alerts for all branches"),
   ("Branch reports","Each branch side by side, plus the total"),
   ("Stock overview","Every product across every branch"),
   ("Activity log","Who changed what, and when")]),
 ("Products and prices","One catalogue for all branches",[
   ("Add and edit","Products, photos, sizes and options"),
   ("Publish","Decide what customers can see online"),
   ("Bulk and Excel","Update many products at once"),
   ("Main price","The price used by every branch"),
   ("Branch price","Different price or hide a product at a branch")]),
 ("Stock across branches","Keep every showroom stocked",[
   ("Adjust any branch","Add, reduce or correct counts anywhere"),
   ("Move stock","Send pieces between any two branches"),
   ("Approve requests","Approve or reject what branches ask for"),
   ("Low stock","Running-out pieces in all branches"),
   ("Stock history","Every change, every branch")]),
 ("Branches and customers","Run the day-to-day business",[
   ("Branches","Add or edit branches, set the main branch"),
   ("Enquiries","All branches' customer requests and status"),
   ("Catalogues","Create, share on WhatsApp, download PDF"),
   ("Business settings","Logo, colours, contact, display options"),
   ("Subscription","Current plan, limits and usage")]),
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
tips=[("All branches, one login","No need to switch accounts between showrooms"),
      ("Same plan limits","Products, branches and storage follow the business plan"),
      ("Changes go live","Published products and prices show on the website within a minute"),
      ("Everything is recorded","The activity log keeps a full history")]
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
a(f'<text x="90" y="{dy+43}" font-size="17" font-weight="600" fill="#8A6422">Owner only:</text>')
items=["Add or remove staff","Website domains","Negative stock setting","(the owner can give you the first two if needed)"]
cx=220
for it in items:
    a(f'<circle cx="{cx}" cy="{dy+37}" r="5" fill="#A67C2E"/><text x="{cx+14}" y="{dy+43}" font-size="16" fill="#1F1D1A">{e(it)}</text>')
    cx+=14+len(it)*8.6+44
a('</svg>')
open('central-admin-guide.svg','w',encoding='utf-8').write('\n'.join(o))
print('bottom', dy+70)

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
a('<text x="60" y="70" font-family="Cormorant Garamond, Georgia, serif" font-weight="600" font-size="47" fill="#FAF9F8">Shopping guide — how to use the website</text>')
a('<text x="60" y="108" font-size="19" fill="#D6D6DA">For retailers: pick your nearest branch, find the designs you need and send your enquiry on WhatsApp in a few taps.</text>')
a('<text x="60" y="134" font-size="15" fill="#D9B25A">No login, no payment online — works on mobile, tablet and computer</text>')

lanes=[
 ("Choose your branch","Nearest showroom first",[
   ("Open the website","For example goldjewelry.com — no sign-up needed"),
   ("Choose a branch","Use “Your branch” at the top of the page"),
   ("Branch details","Address, phone, WhatsApp and opening hours"),
   ("Switch any time","Prices and stock change to that branch"),
   ("Our branches","See every showroom on one page")]),
 ("Find designs","Browse the collection",[
   ("Categories","Rings, Necklaces, Earrings and more"),
   ("Search","Type a design name or product code"),
   ("Filters","Price range, or only in-stock pieces"),
   ("Sort","Newest, price low to high or high to low"),
   ("Catalogues","Ready collections shared by the jeweller")]),
 ("Check a design","Everything on one page",[
   ("Photos","Tap to see all pictures of the piece"),
   ("Choose options","Size, purity or length that you need"),
   ("Price","The price at your selected branch"),
   ("Stock","In stock, limited or out of stock there"),
   ("Other branches","See where else the piece is available")]),
 ("Send your enquiry","Straight to the branch",[
   ("Add to enquiry","Choose quantity and add the piece"),
   ("Review your list","Change quantities or remove pieces"),
   ("Your details","Name, phone and city — optional"),
   ("Send on WhatsApp","Opens a chat with your branch, message ready"),
   ("Get a reply","The branch confirms availability and price")]),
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
        g = li==3 and si>=3
        a(f'<g filter="url(#sh)"><rect x="{cx}" y="{y+18}" width="{chipW}" height="{chipH}" rx="14" fill="{"#E5F2EC" if g else "#FFFFFF"}" stroke="{"#1F7A4D" if g else "#E4E4E4"}"/></g>')
        a(f'<circle cx="{cx+28}" cy="{y+50}" r="15" fill="{"#1F7A4D" if g else "#161618"}"/><text x="{cx+28}" y="{y+55}" text-anchor="middle" font-size="14" font-weight="700" fill="{"#FFFFFF" if g else "#D9B25A"}">{si+1}</text>')
        a(f'<text x="{cx+52}" y="{y+56}" font-size="18" font-weight="600" fill="{"#1F7A4D" if g else "#161618"}">{e(t)}</text>')
        for k,line in enumerate(wrap(d,25)):
            a(f'<text x="{cx+20}" y="{y+90+k*20}" font-size="15" fill="{"#245F45" if g else "#6F6F79"}">{e(line)}</text>')
        if si<len(steps)-1:
            a(f'<line x1="{cx+chipW+3}" y1="{y+18+chipH/2}" x2="{cx+chipW+step-3}" y2="{y+18+chipH/2}" stroke="#B9B9C0" stroke-width="2" marker-end="url(#ar)"/>')
        cx+=chipW+step
    y+=laneH+16

ty=y+8
a(f'<text x="60" y="{ty+6}" font-size="14" fill="#C48C1F" letter-spacing="3">GOOD TO KNOW</text>')
tips=[("Prices are per branch","Price and stock shown are for the branch you selected"),
      ("Your list stays saved","Change branch or come back later — your list is kept"),
      ("Not in stock here?","Check “Other branches” or switch to another branch"),
      ("No payment online","You confirm and pay directly with the jeweller")]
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
a(f'<text x="90" y="{dy+43}" font-size="17" font-weight="600" fill="#8C6210">Got a link?</text>')
items=["Catalogue link on WhatsApp: open it, pick designs and tap Enquire","Product link: opens that design directly at the right branch"]
cx=230
for it in items:
    a(f'<circle cx="{cx}" cy="{dy+37}" r="5" fill="#C48C1F"/><text x="{cx+14}" y="{dy+43}" font-size="16" fill="#161618">{e(it)}</text>')
    cx+=14+len(it)*9.2+40
a('</svg>')
open('retailer-guide.svg','w',encoding='utf-8').write('\n'.join(o))
print('bottom', dy+70)

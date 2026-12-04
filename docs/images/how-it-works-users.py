from html import escape as e
W,H=1800,1010
def wrap(t,n):
    out=['']
    for w in t.split():
        if len(out[-1])+len(w)+1>n and out[-1]: out.append(w)
        else: out[-1]=(out[-1]+' '+w).strip()
    return out

o=[]
a=o.append
a(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" font-family="Segoe UI, Inter, Arial, sans-serif">')
a('''<defs>
<marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#C2B49A"/></marker>
<marker id="ag" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#1F7A4D"/></marker>
<filter id="sh" x="-5%" y="-5%" width="110%" height="125%"><feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#1F1D1A" flood-opacity="0.08"/></filter>
</defs>''')
a(f'<rect width="{W}" height="{H}" fill="#FAF7F2"/>')
a('<text x="60" y="72" font-family="Georgia, serif" font-size="42" fill="#1F1D1A">How JewelleryHub works — a simple guide</text>')
a('<text x="60" y="108" font-size="19" fill="#6B645A">Who does what, step by step. Your own jewellery website, your branches, your stock — and customers who reach you on WhatsApp.</text>')

lanes=[
 ("JewelleryHub team","Sets up your business","#1F1D1A","#FAF7F2","#D9B25A",[
   ("Create your account","Business name and owner login"),
   ("Choose a plan","Starter, Professional or Premium"),
   ("Connect website","Your own address, e.g. surana.com"),
   ("Ongoing support","Plan upgrades and payments")]),
 ("Business owner","Runs the whole business","#FFFFFF","#1F1D1A","#A67C2E",[
   ("Sign in","From any computer or phone"),
   ("Add your branches","Surat, Mumbai, Ahmedabad…"),
   ("Add products","Photos, sizes, purity, price"),
   ("Stock per branch","Each branch: own qty & price"),
   ("Add your team","Managers and staff logins"),
   ("Share catalogues","Send a link or PDF on WhatsApp")]),
 ("Branch manager & staff","Look after one branch","#FFFFFF","#1F1D1A","#A67C2E",[
   ("Sign in","See only your own branch"),
   ("Update stock","Add, reduce or correct"),
   ("Move stock","Ask another branch to send"),
   ("Answer enquiries","Mark contacted or converted")]),
 ("Retailer (your customer)","Shops your collection","#FFFFFF","#1F1D1A","#A67C2E",[
   ("Open your website","No sign-up needed"),
   ("Choose a branch","Nearest showroom"),
   ("Browse designs","Real stock & price there"),
   ("Add to enquiry","Choose size and quantity"),
   ("Send on WhatsApp","Goes to that branch's number"),
   ("Branch replies","You close the deal directly")]),
]
x0=60; labW=280; gap=20; step=18; chipW=(W-120-labW-gap-5*step)//6; chipH=112
y=150; laneH=chipH+40; centers={}
for li,(title,sub,bg,fg,acc,steps) in enumerate(lanes):
    a(f'<rect x="{x0}" y="{y}" width="{W-120}" height="{laneH}" rx="20" fill="{"#F4EFE6" if li%2==0 else "#F8F3EA"}"/>')
    a(f'<g filter="url(#sh)"><rect x="{x0+16}" y="{y+20}" width="{labW-16}" height="{chipH}" rx="16" fill="{bg}" stroke="#E7DFD1"/></g>')
    a(f'<rect x="{x0+16}" y="{y+20}" width="8" height="{chipH}" rx="4" fill="{acc}"/>')
    tl=wrap(title,17)
    for k,line in enumerate(tl): a(f'<text x="{x0+42}" y="{y+(62 if len(tl)==1 else 52)+k*26}" font-family="Georgia, serif" font-size="23" fill="{fg}">{e(line)}</text>')
    a(f'<text x="{x0+42}" y="{y+(92 if len(tl)==1 else 110)}" font-size="15" fill="{"#A99F8E" if bg=="#1F1D1A" else "#6B645A"}">{e(sub)}</text>')
    cx=x0+labW+gap
    for si,(t,d) in enumerate(steps):
        last = li==3 and si>=4
        fill = "#E5F2EC" if last else "#FFFFFF"
        stroke = "#1F7A4D" if last else "#E7DFD1"
        num = "#1F7A4D" if last else ("#1F1D1A" if li==0 else "#A67C2E")
        a(f'<g filter="url(#sh)"><rect x="{cx}" y="{y+20}" width="{chipW}" height="{chipH}" rx="14" fill="{fill}" stroke="{stroke}"/></g>')
        a(f'<circle cx="{cx+28}" cy="{y+52}" r="15" fill="{num}"/><text x="{cx+28}" y="{y+57}" text-anchor="middle" font-size="14" font-weight="700" fill="#FFFFFF">{si+1}</text>')
        a(f'<text x="{cx+52}" y="{y+58}" font-size="17" font-weight="600" fill="{"#1F7A4D" if last else "#1F1D1A"}">{e(t)}</text>')
        for k,line in enumerate(wrap(d,24)): a(f'<text x="{cx+18}" y="{y+92+k*19}" font-size="14.5" fill="{"#2E5D47" if last else "#6B645A"}">{e(line)}</text>')
        centers[(li,si)]=(cx,y+20)
        if si<len(steps)-1:
            a(f'<line x1="{cx+chipW+3}" y1="{y+20+chipH/2}" x2="{cx+chipW+step-3}" y2="{y+20+chipH/2}" stroke="#C2B49A" stroke-width="2" marker-end="url(#ar)"/>')
        cx+=chipW+step
    y+=laneH+18

rx,ry=centers[(3,4)]; bx,by=centers[(2,3)]
a(f'<path d="M{rx+chipW/2},{ry} C{rx+chipW/2},{ry-40} {bx+chipW/2+60},{by+chipH+40} {bx+chipW/2+20},{by+chipH+4}" fill="none" stroke="#1F7A4D" stroke-width="2.5" stroke-dasharray="7 6" marker-end="url(#ag)"/>')
a(f'<rect x="{rx-150}" y="{ry-36}" width="170" height="28" rx="14" fill="#1F7A4D"/><text x="{rx-65}" y="{ry-17}" text-anchor="middle" font-size="14" font-weight="600" fill="#FFFFFF">enquiry arrives</text>')


ty=y+6
a(f'<text x="60" y="{ty+8}" font-size="14" fill="#A67C2E" letter-spacing="3">GOOD TO KNOW</text>')
tips=[("Every branch is separate","Own stock, own price, own WhatsApp number"),
      ("Staff see only their branch","Owners and central admins see everything"),
      ("No online payment","Customers enquire; you deal with them directly"),
      ("Your data is private","Other businesses on JewelleryHub never see it")]
tw=(W-120-3*24)//4
for i,(t,d) in enumerate(tips):
    tx=60+i*(tw+24)
    a(f'<g filter="url(#sh)"><rect x="{tx}" y="{ty+24}" width="{tw}" height="96" rx="14" fill="#FFFFFF" stroke="#E7DFD1"/></g>')
    a(f'<rect x="{tx}" y="{ty+24}" width="{tw}" height="6" rx="3" fill="#D9B25A"/>')
    a(f'<text x="{tx+22}" y="{ty+66}" font-size="18" font-weight="600" fill="#1F1D1A">{e(t)}</text>')
    a(f'<text x="{tx+22}" y="{ty+94}" font-size="15" fill="#6B645A">{e(d)}</text>')
a('</svg>')
open('how-it-works-users.svg','w',encoding='utf-8').write('\n'.join(o))
print('height used', ty+130, 'chipW', chipW)

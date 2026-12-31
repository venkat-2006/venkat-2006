import { writeFileSync } from 'node:fs';

function render(weeks) {
  if (!Array.isArray(weeks) || weeks.length<50 || weeks.length>54) throw Error("Invalid calendar");
  const cells=weeks.flat(), sum=cells.reduce((a,b)=>a+b.count,0), active=cells.filter(d=>d.count>0).length;
  const max=Math.max(...cells.map(d=>d.count)), fmt=n=>Number(n.toFixed(1)), W=860,H=300;
  const p=(w,d,z=0)=>[fmt(32+w*14+d*8),fmt(222-w*1.45+d*5.5-z)];
  const polygon=(ps,fill)=>`<polygon points="${ps.map(x=>x.join(",")).join(" ")}" fill="${fill}"/>`;
  const pal=[["#1d2d3d","#122133","#162639"],["#1e6b70","#114a50","#17565c"],["#21a497","#12675f","#1a837c"],["#69dfb0","#29966f","#38b18a"],["#c3ffd6","#4bba8b","#82d9ad"]];
  const level=n=>n===0?0:n<=2?1:n<=5?2:n<=12?3:4;
  const tiles=[];
  for(let w=weeks.length-1;w>=0;w--) for(const cell of weeks[w]) {
    const d=new Date(cell.date+"T00:00:00Z").getUTCDay(), n=cell.count;
    const z=n?5+8*Math.log2(n+1):1.5, [top,right,front]=pal[level(n)];
    const a=p(w,d,z),b=p(w+.88,d,z),c=p(w+.88,d+.86,z),e=p(w,d+.86,z);
    tiles.push(polygon([b,p(w+.88,d),p(w+.88,d+.86),c],right),polygon([e,c,p(w+.88,d+.86),p(w,d+.86)],front),polygon([a,b,c,e],top));
  }
  let lastMonth="";
  const months=[];
  weeks.forEach((week,w)=>{const date=new Date(week[0].date+"T00:00:00Z"),m=date.toLocaleString("en",{month:"short",timeZone:"UTC"}); if(m!==lastMonth&&w>0&&w<weeks.length-2){const [x,y]=p(w,7.5);months.push(`<text x="${x}" y="${fmt(y+19)}" fill="#7d98a9" font-size="10">${m}</text>`);} lastMonth=m;});
  const path=[p(0,7.45),p(weeks.length,7.45),p(weeks.length,0),p(0,0),p(0,7.45)].map((v,i)=>(i?"L":"M")+v.join(" ")).join(" ");
  const frontPath=[p(0,7.45),p(weeks.length,7.45)].map((v,i)=>(i?"L":"M")+v.join(" ")).join(" ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
<title id="title">Contribution City</title><desc id="desc">${sum} contributions over the displayed calendar. Taller isometric blocks indicate more activity. A moving light traces the city.</desc>
<defs><linearGradient id="bg" x2="1" y2="1"><stop stop-color="#111d2b"/><stop offset="1" stop-color="#07121c"/></linearGradient><filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3"/></filter></defs>
<style>text{font-family:ui-monospace,SFMono-Regular,Consolas,monospace} @media(prefers-reduced-motion:reduce){.motion{display:none}}</style>
<rect x="1" y="1" width="858" height="298" rx="17" fill="url(#bg)" stroke="#293e4f"/>
<text x="27" y="34" font-size="19" font-weight="700" fill="#e7faff" letter-spacing="1.2">CONTRIBUTION CITY</text>
<text x="28" y="52" font-size="10.5" fill="#8faab9" letter-spacing=".8">ONE YEAR · ONE BLOCK PER DAY</text>
<text x="833" y="34" font-size="20" font-weight="700" text-anchor="end" fill="#a4fbd0">${sum.toLocaleString("en-US")}</text>
<text x="833" y="51" font-size="10.5" text-anchor="end" fill="#8faab9">${active} active days · peak ${max}</text>
<g transform="translate(0 -20)"><path d="${path} Z" fill="#0d202d" stroke="#20394a" stroke-width="1"/>
${tiles.join("")}
<path d="${frontPath}" fill="none" stroke="#284f51" stroke-width="1.2"/>
<g class="motion"><path d="${frontPath}" fill="none" stroke="#58efb0" stroke-width="3" stroke-linecap="round" pathLength="100" stroke-dasharray="9 91" stroke-dashoffset="0" opacity=".8"><animate attributeName="stroke-dashoffset" values="9;-100" dur="10s" repeatCount="indefinite"/></path><g><circle r="7" fill="#60ffc0" opacity=".7" filter="url(#glow)"/><circle r="3" fill="#d4ffed"/><animateMotion path="${frontPath}" dur="10s" repeatCount="indefinite"/></g></g>
${months.join("")}
</g><text x="28" y="281" fill="#8faab9" font-size="10">ACTIVITY</text>
${pal.map((c,i)=>`<rect x="${91+i*14}" y="271" width="10" height="10" rx="2" fill="${c[0]}"/>`).join("")}<text x="168" y="281" fill="#8faab9" font-size="10">HIGH</text>
<text x="833" y="281" text-anchor="end" fill="#8faab9" font-size="10">HEIGHT = CONTRIBUTION COUNT</text></svg>`;
}

const token = process.env.GITHUB_TOKEN;
const login = process.env.GITHUB_REPOSITORY_OWNER;
if (!token || !login) throw new Error('Missing GitHub Actions environment');
const query = 'query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}';
const response=await fetch('https://api.github.com/graphql',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json','User-Agent':'contribution-city'},body:JSON.stringify({query,variables:{login}})});
if(!response.ok)throw Error('GitHub API returned '+response.status);
const result=await response.json();
if(result.errors?.length)throw Error('Contribution calendar query failed: '+result.errors.map(e=>e.message).join('; '));
const weeks=result.data?.user?.contributionsCollection?.contributionCalendar?.weeks;
if(!weeks?.length)throw Error('No calendar returned');
const calendar=weeks.map(w=>w.contributionDays.map(d=>({date:d.date,count:d.contributionCount})));
if(calendar.flat().some(d=>!Number.isInteger(d.count)||d.count<0||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)))throw Error('Invalid contribution data');
const svg=render(calendar);
writeFileSync('assets/contribution-city.svg',svg);

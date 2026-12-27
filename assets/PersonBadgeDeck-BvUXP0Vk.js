import{r as h,j as o}from"./vendor-react-BaEmuX5g.js";import{J as N}from"./vendor-qr-barcode-B1Tq3AmO.js";import{g as c,o as T,h as E}from"./index-CkQVke1_.js";import{G as $,S as O,D as C,I as P}from"./vendor-icons-EdgPRxBT.js";function M(t){const i=[];return(t.members||[]).filter(e=>e&&e.fullName&&e.fullName.trim()!=="").forEach((e,r)=>{const l=e.grade?`ชั้น ${e.grade}`:"นักเรียน/นักศึกษา",f=e.age?` • อายุ ${e.age} ปี`:"";i.push({badgeCode:`${t.teamCode}-S${r+1}`,role:"student",personName:e.fullName.trim(),subtitle:`${l}${f}`,teamCode:t.teamCode,teamName:t.teamName,school:t.school,province:t.province,robotName:t.robotName})}),t.mentorName&&t.mentorName.trim()&&i.push({badgeCode:`${t.teamCode}-T1`,role:"mentor",personName:t.mentorName.trim(),subtitle:"อาจารย์ผู้ควบคุมทีม / โค้ช",teamCode:t.teamCode,teamName:t.teamName,school:t.school,province:t.province,robotName:t.robotName}),i}function z(t){const i=document.createElement("canvas");return N(i,t,{format:"CODE128",lineColor:"#000000",background:"#ffffff",width:2.6,height:82,margin:14,displayValue:!0,font:"monospace",fontSize:18,fontOptions:"bold",textMargin:6}),i.toDataURL("image/png")}function D(t){return new Promise(i=>{const s=new Image;s.crossOrigin="anonymous",s.onload=()=>i(s),s.onerror=()=>i(null),s.src=t})}async function S(t,i){const s=document.createElement("canvas");s.width=900,s.height=1320;const e=s.getContext("2d");if(!e)return;const r=t.role==="mentor",l=e.createLinearGradient(0,0,900,1320);r?(l.addColorStop(0,"#0f1116"),l.addColorStop(.55,"#171a22"),l.addColorStop(1,"#0b0c10")):(l.addColorStop(0,"#ffffff"),l.addColorStop(.7,"#f8fafc"),l.addColorStop(1,"#fff1f2")),e.fillStyle=l,e.fillRect(0,0,900,1320),e.fillStyle=r?"#d4a351":"#d71920",e.fillRect(0,0,900,18),e.fillStyle=r?"#2a2f3c":"#e2e8f0",e.beginPath(),e.roundRect(380,48,140,22,11),e.fill(),e.fillStyle=r?"#f5c76b":"#d71920",e.font='700 28px "JetBrains Mono", monospace',e.textAlign="center",e.fillText("EDU ZERO ERROR • ภารกิจไร้พลาด",450,132),e.fillStyle=r?"rgba(255,255,255,0.68)":"#64748b",e.font="500 22px -apple-system, sans-serif",e.fillText("สาขาวิชาคอมพิวเตอร์ศึกษา คณะครุศาสตร์ มหาวิทยาลัยนครพนม",450,172);const f=480,p=62,g=(900-f)/2,n=216;e.fillStyle=r?"#ffffff":"#111318",e.beginPath(),e.roundRect(g,n,f,p,31),e.fill(),e.fillStyle=r?"#111318":"#ffffff",e.font="700 25px -apple-system, sans-serif",e.fillText(r?"MENTOR • อาจารย์ผู้ควบคุมทีม":"COMPETITOR • นักเรียน / นักศึกษา",450,n+40),e.fillStyle=r?"#ffffff":"#111318",e.font="700 50px -apple-system, sans-serif",e.fillText(t.personName.slice(0,28),450,372),e.fillStyle=r?"rgba(255,255,255,0.72)":"#475569",e.font="500 26px -apple-system, sans-serif",e.fillText(t.subtitle,450,420),e.fillStyle=r?"rgba(255,255,255,0.06)":"#ffffff",e.strokeStyle=r?"rgba(255,255,255,0.14)":"rgba(17,19,24,0.1)",e.lineWidth=2,e.beginPath(),e.roundRect(72,472,756,236,24),e.fill(),e.stroke(),e.textAlign="left";const a=(j,x,m,u=!1)=>{e.fillStyle=r?"rgba(255,255,255,0.58)":"#64748b",e.font="500 24px -apple-system, sans-serif",e.fillText(j,110,m),e.fillStyle=u?r?"#f5c76b":"#d71920":r?"#ffffff":"#111318",e.font="700 26px -apple-system, monospace",e.textAlign="right",e.fillText(x.slice(0,30),790,m),e.textAlign="left"};a("ชื่อทีม",t.teamName,534,!0),a("สถานศึกษา",t.school,594),a("ชื่อหุ่นยนต์",t.robotName||"-",654);const d=756,y=260,w=72,k=772;e.fillStyle="#ffffff",e.strokeStyle=r?"rgba(245,199,107,0.55)":"rgba(17,19,24,0.14)",e.lineWidth=3,e.beginPath(),e.roundRect(w,k,d,y,22),e.fill(),e.stroke();const b=await D(i);if(b){const j=Math.min(d-60,660),x=b.height/b.width,m=Math.min(y-44,j*x),u=m/x;e.drawImage(b,w+(d-u)/2,k+(y-m)/2,u,m)}e.textAlign="center",e.fillStyle=r?"#f5c76b":"#d71920",e.font="700 24px -apple-system, sans-serif",e.fillText("ใช้ยิงบาร์โค้ดเช็คชื่อรายงานตัว ณ จุดลงทะเบียนหน้างาน",450,1110),e.fillStyle=r?"rgba(255,255,255,0.68)":"#475569",e.font="500 22px -apple-system, sans-serif",e.fillText("วันจันทร์ที่ 18 มกราคม พ.ศ. 2570 • คณะครุศาสตร์ มหาวิทยาลัยนครพนม",450,1152);const v=document.createElement("a"),R=r?"MENTOR_BLACK":"STUDENT_WHITE";v.download=`${t.badgeCode}_${R}_${t.personName.replace(/\s+/g,"_")}.png`,v.href=s.toDataURL("image/png"),v.click()}function B(t,i){var e,r;const s=t.map(l=>{const f=l.role==="mentor",p=i[l.badgeCode]||"",g=E(p)?p:"";return`
        <div class="badge ${f?"badge-mentor":"badge-student"}">
          <div class="accent"></div>
          <div class="punch"></div>
          <div class="kicker">EDU ZERO ERROR • ภารกิจไร้พลาด</div>
          <div class="role-pill">${f?"MENTOR • อาจารย์ผู้ควบคุมทีม":"COMPETITOR • นักเรียน / นักศึกษา"}</div>
          <div class="person-name">${c(l.personName)}</div>
          <div class="person-sub">${c(l.subtitle)}</div>
          <div class="meta-box">
            <div><span>ทีม</span><strong>${c(l.teamName)}</strong></div>
            <div><span>สถานศึกษา</span><strong>${c(l.school)}</strong></div>
            <div><span>หุ่นยนต์</span><strong>${c(l.robotName||"-")}</strong></div>
          </div>
          <div class="barcode-wrap">
            ${g?`<img src="${g}" alt="${c(l.badgeCode)}" />`:""}
          </div>
          <div class="foot">ยิงบาร์โค้ดเช็คชื่อรายงานตัว • 18 ม.ค. 2570</div>
        </div>
      `}).join("");T(`<!doctype html>
  <html lang="th">
  <head>
    <meta charset="utf-8" />
    <title>บัตรประจำตัวบาร์โค้ด EDU ZERO ERROR — ${c(((e=t[0])==null?void 0:e.teamCode)||"")}</title>
    <style>
      * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      body { font-family: 'IBM Plex Sans Thai', -apple-system, sans-serif; margin: 0; padding: 20px; background: #f1f5f9; color: #111318; }
      .toolbar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
      .toolbar button { padding: 10px 18px; background: #d71920; color: #fff; border: 0; border-radius: 10px; font-weight: 700; cursor: pointer; }
      .grid { display: grid; grid-template-columns: repeat(2, 8.6cm); gap: 16px; justify-content: center; }
      .badge {
        width: 8.6cm; height: 12.6cm; border-radius: 16px; overflow: hidden;
        padding: 16px 14px 14px; position: relative; display: flex; flex-direction: column; align-items: center; text-align: center;
        border: 1px solid rgba(17,19,24,0.14); page-break-inside: avoid;
      }
      .badge-student { background: #ffffff; color: #111318; }
      .badge-mentor { background: #111318; color: #ffffff; border-color: #2c3140; }
      .accent { position: absolute; top: 0; left: 0; right: 0; height: 8px; background: #d71920; }
      .badge-mentor .accent { background: #d4a351; }
      .punch { width: 44px; height: 8px; border-radius: 99px; background: #e2e8f0; margin-top: 6px; margin-bottom: 10px; }
      .badge-mentor .punch { background: #2c3140; }
      .kicker { font-family: monospace; font-size: 10.5px; font-weight: 700; letter-spacing: 0.04em; color: #d71920; }
      .badge-mentor .kicker { color: #f5c76b; }
      .role-pill {
        margin-top: 8px; padding: 4px 12px; border-radius: 999px; font-size: 11px; font-weight: 700;
        background: #111318; color: #ffffff;
      }
      .badge-mentor .role-pill { background: #ffffff; color: #111318; }
      .person-name { margin-top: 12px; font-size: 18px; font-weight: 700; line-height: 1.2; }
      .person-sub { margin-top: 3px; font-size: 11px; opacity: 0.72; }
      .meta-box {
        width: 100%; margin-top: 12px; padding: 8px 10px; border-radius: 10px; font-size: 11px; text-align: left;
        background: #f8fafc; border: 1px solid rgba(17,19,24,0.08);
      }
      .badge-mentor .meta-box { background: rgba(255,255,255,0.07); border-color: rgba(255,255,255,0.14); }
      .meta-box > div { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; }
      .meta-box span { opacity: 0.65; }
      .barcode-wrap {
        width: 100%; margin-top: auto; padding: 8px 6px; background: #ffffff; border-radius: 12px;
        border: 1px solid rgba(17,19,24,0.14); display: flex; align-items: center; justify-content: center;
      }
      .barcode-wrap img { width: 100%; max-height: 82px; object-fit: contain; display: block; }
      .foot { margin-top: 8px; font-size: 9.5px; opacity: 0.68; }
      @media print {
        body { background: #ffffff; padding: 0; }
        .toolbar { display: none; }
      }
    </style>
  </head>
  <body>
    <div class="toolbar">
      <div><strong>ชุดบัตรประจำตัวบาร์โค้ดทีม ${c(((r=t[0])==null?void 0:r.teamCode)||"")}</strong> (นักเรียน/นักศึกษาสีขาว • อาจารย์สีดำ)</div>
      <button type="button" data-print-trigger>พิมพ์บัตรทั้งหมด (A4)</button>
    </div>
    <div class="grid">${s}</div>
  </body>
  </html>`,1024,780)}const H=t=>{const i=h.useMemo(()=>M(t),[t]),[s,e]=h.useState({});h.useEffect(()=>{const n={};i.forEach(a=>{try{n[a.badgeCode]=z(a.badgeCode)}catch{n[a.badgeCode]=""}}),e(n)},[i]);const r=i.filter(n=>n.role==="student").length,l=i.filter(n=>n.role==="mentor").length,[f,p]=h.useState(!1),g=async()=>{p(!0);for(const n of i){const a=s[n.badgeCode];a&&(await S(n,a),await new Promise(d=>setTimeout(d,220)))}p(!1)};return o.jsxs("div",{children:[o.jsxs("div",{style:{display:"flex",flexWrap:"wrap",justifyContent:"space-between",alignItems:"center",gap:"0.75rem",marginBlockEnd:"1rem"},children:[o.jsxs("div",{style:{display:"flex",flexWrap:"wrap",gap:"0.5rem",alignItems:"center"},children:[o.jsxs("span",{className:"chip",style:{background:"#ffffff",color:"#111318",border:"1px solid rgba(17,19,24,0.16)"},children:[o.jsx($,{size:13,"aria-hidden":"true"}),"บัตรนักเรียน/นักศึกษา (สีขาว) ",r," ใบ"]}),o.jsxs("span",{className:"chip",style:{background:"#111318",color:"#ffffff",border:"1px solid #2b2f3a"},children:[o.jsx(O,{size:13,"aria-hidden":"true"}),"บัตรอาจารย์ (สีดำ) ",l," ใบ"]})]}),o.jsxs("div",{style:{display:"flex",flexWrap:"wrap",gap:"0.5rem"},children:[o.jsxs("button",{type:"button",className:"btn btn-primary btn-sm",onClick:g,disabled:f||Object.keys(s).length===0,children:[o.jsx(C,{size:15,"aria-hidden":"true"}),f?"กำลังดาวน์โหลด...":`ดาวน์โหลดทุกใบ PNG (${i.length} ใบ)`]}),o.jsxs("button",{type:"button",className:"btn btn-dark btn-sm",onClick:()=>B(i,s),disabled:Object.keys(s).length===0,children:[o.jsx(P,{size:15,"aria-hidden":"true"}),"พิมพ์บัตรทั้งหมด (A4)"]})]})]}),o.jsx("div",{style:{display:"grid",gap:"1rem",gridTemplateColumns:"repeat(auto-fit, minmax(16.5rem, 1fr))"},children:i.map(n=>{const a=n.role==="mentor",d=s[n.badgeCode];return o.jsxs("div",{style:{borderRadius:"22px",overflow:"hidden",background:a?"linear-gradient(160deg, #111318 0%, #1d212c 60%, #0b0c10 100%)":"linear-gradient(160deg, #ffffff 0%, #f8fafc 70%, #fff1f2 100%)",color:a?"#ffffff":"#111318",border:a?"1px solid rgba(255,255,255,0.14)":"1px solid rgba(17,19,24,0.12)",boxShadow:a?"0 16px 36px rgba(0,0,0,0.28)":"0 14px 32px rgba(17,19,24,0.08)",display:"flex",flexDirection:"column",position:"relative"},children:[o.jsx("div",{style:{height:6,background:a?"#d4a351":"#d71920"}}),o.jsxs("div",{style:{padding:"1.1rem 1.15rem 1.15rem",display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center",flex:1},children:[o.jsx("div",{className:"mono",style:{fontSize:"0.68rem",fontWeight:700,letterSpacing:"0.04em",color:a?"#f5c76b":"#d71920"},children:"EDU ZERO ERROR • ภารกิจไร้พลาด"}),o.jsx("span",{style:{marginTop:"0.55rem",padding:"0.24rem 0.75rem",borderRadius:"999px",fontSize:"0.72rem",fontWeight:700,background:a?"#ffffff":"#111318",color:a?"#111318":"#ffffff"},children:a?"MENTOR • อาจารย์ผู้ควบคุมทีม":"COMPETITOR • นักเรียน/นักศึกษา"}),o.jsx("div",{style:{marginTop:"0.8rem",fontSize:"1.12rem",fontWeight:700,lineHeight:1.25,color:a?"#ffffff":"#111318"},children:n.personName}),o.jsx("div",{style:{marginTop:"0.2rem",fontSize:"0.78rem",color:a?"rgba(255,255,255,0.68)":"#64748b"},children:n.subtitle}),o.jsxs("div",{style:{width:"100%",marginTop:"0.85rem",padding:"0.55rem 0.75rem",borderRadius:"12px",background:a?"rgba(255,255,255,0.07)":"rgba(17,19,24,0.035)",fontSize:"0.76rem",textAlign:"left",display:"flex",flexDirection:"column",gap:"0.2rem"},children:[o.jsxs("div",{style:{display:"flex",justifyContent:"space-between",gap:8},children:[o.jsx("span",{style:{opacity:.68},children:"ทีม"}),o.jsx("strong",{style:{color:a?"#f5c76b":"#d71920"},children:n.teamName})]}),o.jsxs("div",{style:{display:"flex",justifyContent:"space-between",gap:8},children:[o.jsx("span",{style:{opacity:.68},children:"สถานศึกษา"}),o.jsx("strong",{style:{textAlign:"right"},children:n.school})]})]}),o.jsx("div",{style:{width:"100%",marginTop:"0.9rem",padding:"0.55rem 0.5rem",borderRadius:"14px",background:"#ffffff",border:a?"2px solid rgba(245,199,107,0.45)":"1px solid rgba(17,19,24,0.12)",display:"flex",alignItems:"center",justifyContent:"center"},children:d?o.jsx("img",{src:d,alt:`บาร์โค้ดสำหรับยิงเช็คชื่อ ${n.badgeCode}`,style:{width:"100%",maxHeight:74,objectFit:"contain",display:"block"}}):o.jsx("div",{style:{height:74}})}),o.jsxs("button",{type:"button",onClick:()=>d&&S(n,d),disabled:!d,style:{marginTop:"0.85rem",width:"100%",padding:"0.55rem 0.85rem",borderRadius:"12px",border:a?"1px solid rgba(255,255,255,0.22)":"1px solid rgba(17,19,24,0.14)",background:a?"rgba(255,255,255,0.1)":"#ffffff",color:a?"#ffffff":"#111318",fontSize:"0.8rem",fontWeight:700,cursor:"pointer",display:"inline-flex",alignItems:"center",justifyContent:"center",gap:6},children:[o.jsx(C,{size:14,"aria-hidden":"true"}),"ดาวน์โหลดบัตร PNG"]})]})]},n.badgeCode)})})]})};export{H as P};

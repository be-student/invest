function prepare(s,idx){
 const a=parse(s).map(x=>({d:x[0],o:+x[1],h:+x[2],l:+x[3],p:+x[4],v:+x[5],rs:idx.get(x[0])>0?+x[4]/idx.get(x[0]):null})).filter(x=>x.o>0&&x.h>0&&x.l>0&&x.p>0&&x.v>0);let atr=0;
 for(let i=0;i<a.length;i++){
  const x=a[i];x.h=Math.max(x.h,x.o,x.p);x.l=Math.min(x.l,x.o,x.p);const tr=Math.max(x.h-x.l,i?Math.abs(x.h-a[i-1].p):0,i?Math.abs(x.l-a[i-1].p):0);x.atrPrev=i>=22?atr:null;atr=i<22?(atr*i+tr)/(i+1):(atr*21+tr)/22;
  x.sig=null;if(i>=21){let z=[];for(let j=i-20;j<i;j++)z.push(Math.log(a[j].p/a[j-1].p));const m=z.reduce((s,v)=>s+v,0)/20;x.sig=Math.sqrt(z.reduce((s,v)=>s+(v-m)**2,0)/19)}
  x.r60=i>=60?x.p/a[i-60].p-1:null;x.h60=i>=60?Math.max(...a.slice(i-60,i).map(z=>z.p)):null;x.hh=i>=21?Math.max(...a.slice(i-21,i+1).map(z=>z.h)):null;
  x.ma={};x.low={};x.rm={};for(const n of [20,40,60]){if(i>=n-1){let z=a.slice(i-n+1,i+1);x.ma[n]=z.reduce((s,t)=>s+t.p,0)/n;x.rm[n]=z.every(t=>t.rs!==null)?z.reduce((s,t)=>s+t.rs,0)/n:null}if(i>=n)x.low[n]=Math.min(...a.slice(i-n,i).map(t=>t.p))}
 }
 return a;
}
function run(a,start,end,f,k,arm,reenter,fill="open"){
 const i0=a.findIndex(x=>x.d>=start),ie=a.findLastIndex(x=>x.d<=end);const p0=a[i0].p;let u=.998/p0,c=0,peak=p0,peakSig=a[i0].sig,entry=p0,floor=0,af=0,armed=arm==="always",ever=armed,pending="",hp=1,mdd=0,ph=p0,hmdd=0,sells=[],buys=0,invalid=0;
 for(let i=i0;i<=ie;i++){const x=a[i],p=x.p,fp=fill==="open"?x.o:p;
 if(pending==="sell"){c=u*fp*.998;u=0;sells.push({i,d:x.d,price:fp,peak,signal:a[i-1].d});pending=""}
 else if(pending==="buy"){u=c*.998/fp;c=0;entry=peak=fp;peakSig=x.sig;floor=af=0;armed=ever;pending="";buys++}
 if(u){if(p>=peak){peak=p;peakSig=x.sig}
 if(!armed&&((arm==="entry100"&&p>=entry*2)||(arm==="rolling50"&&x.r60!==null&&x.r60>=.5)||(arm==="rolling80"&&x.r60!==null&&x.r60>=.8))){armed=ever=true;peakSig=x.sig}
 if(armed){let b=false;const v=x.sig===null?null:peak*Math.exp(-k*x.sig*Math.sqrt(10));const ch=x.hh!==null&&x.atrPrev!==null?x.hh-(f==="ensemble"?3:k)*x.atrPrev:null;
 if(f==="fixed")b=p<=peak*(1-k);
 if(f==="vol_float")b=v!==null&&p<=v;
 if(f==="vol_ratchet"||f==="vol_combo"){if(v!==null)floor=Math.max(floor,v);b=floor>0&&p<=floor&&(f!=="vol_combo"||p<x.ma[40])}
 if(f==="vol_peak"){if(peakSig!==null)floor=Math.max(floor,peak*Math.exp(-k*peakSig*Math.sqrt(10)));b=floor>0&&p<=floor}
 if(f==="ma")b=x.ma[k]!==undefined&&p<x.ma[k];
 if(f==="channel")b=x.low[k]!==undefined&&p<x.low[k];
 if(f==="atr"||f==="atr_ratchet"||f==="ensemble"){if(ch!==null)af=Math.max(af,ch);if(f==="atr")b=ch!==null&&p<=ch;if(f==="atr_ratchet")b=af>0&&p<=af;if(f==="ensemble")b=[p<=peak*.8,p<x.ma[40],af>0&&p<=af].filter(Boolean).length>=2}
 if(f==="relative"||f==="relative_combo"){if(x.rs===null||x.rm[k]==null)invalid++;else b=x.rs<x.rm[k]&&(f==="relative"||p<x.ma[k])}
 if(b)pending="sell";
 }
 }else if(reenter&&x.h60!==null&&p>x.h60)pending="buy";
 const eq=c+u*p;hp=Math.max(hp,eq);mdd=Math.min(mdd,eq/hp-1);ph=Math.max(ph,p);hmdd=Math.min(hmdd,p/ph-1)
 }
 const final=c+u*a[ie].p,hold=.998*a[ie].p/p0,top=Math.max(...a.slice(i0,ie+1).map(x=>x.p));let mature=0,early=0;for(const t of sells)if(t.i+60<=ie){mature++;if(a.slice(t.i+1,t.i+61).some(x=>x.p>t.peak))early++}
 return {ret:100*(final-1),hold:100*(hold-1),excess:100*(final-hold),mdd:100*mdd,holdMDD:100*hmdd,cap:top>p0?100*(final-1)/(top/p0-1):null,active:ever,sells:sells.length,buys,mature,early,invalid,first:sells[0]?.d??"",firstPrice:sells[0]?.price??null};
}

function test(a,start,end,cfg){
 const {family,k,arm,reentry,confirm=1,fee=.002}=cfg;let i0=a.findIndex(x=>x.d>=start),ie=a.findLastIndex(x=>x.d<=end);
 let units=(1-fee)/a[i0].p,cash=0,peak=a[i0].p,entry=peak,armed=false,ever=false,armDate="",pending="",floor=0,peakSigma=null,streak=0,eqPeak=1,mdd=0,days=0,trades=[];
 const initial=entry;const vol=i=>{if(i<21)return null;const z=[];for(let j=i-20;j<i;j++)z.push(Math.log(a[j].p/a[j-1].p));const m=z.reduce((s,x)=>s+x,0)/20;return Math.sqrt(z.reduce((s,x)=>s+(x-m)**2,0)/19)};
 const avg=(i,n)=>i+1>=n?a.slice(i-n+1,i+1).reduce((s,x)=>s+x.p,0)/n:null;
 for(let i=i0;i<=ie;i++){let {d,p}=a[i];if(pending==="sell"){cash=units*p*(1-fee);units=0;trades.push({side:"sell",date:d,price:p,signal:a[i-1].d,peak,armDate});pending="";streak=0}
 else if(pending==="buy"){units=cash*(1-fee)/p;cash=0;peak=entry=p;armed=ever;armDate=d;floor=0;peakSigma=null;streak=0;trades.push({side:"buy",date:d,price:p,signal:a[i-1].d});pending=""}
 if(units){days++;let s=vol(i);if(p>=peak){peak=p;peakSigma=s}const g=arm==="entry100"?p/entry-1:i>=60?p/a[i-60].p-1:-Infinity;const threshold=arm==="rolling50"?.5:arm==="rolling80"?.8:1;
 if(!armed&&g>=threshold){armed=true;ever=true;armDate=d;peakSigma=s}
 if(armed){let breach=false;const cur=s===null?null:peak*Math.exp(-k*s*Math.sqrt(10));
 if(family==="fixed")breach=p<=peak*(1-k);
 if(family==="vol_float")breach=cur!==null&&p<=cur;
 if(family==="vol_ratchet"||family==="vol_combo"){if(cur!==null)floor=Math.max(floor,cur);breach=floor>0&&p<=floor;if(family==="vol_combo"){const ma=avg(i,40);breach=breach&&ma!==null&&p<ma}}
 if(family==="vol_peak"){if(peakSigma!==null)floor=Math.max(floor,peak*Math.exp(-k*peakSigma*Math.sqrt(10)));breach=floor>0&&p<=floor}
 if(family==="ma"){const ma=avg(i,k);breach=ma!==null&&p<ma}
 if(family==="channel")breach=i>=k&&p<Math.min(...a.slice(i-k,i).map(x=>x.p));
 streak=breach?streak+1:0;if(streak>=confirm)pending="sell";
 }}
 else if(reentry&&i>=60&&p>Math.max(...a.slice(i-60,i).map(x=>x.p)))pending="buy";
 const eq=cash+units*p;eqPeak=Math.max(eqPeak,eq);mdd=Math.min(mdd,eq/eqPeak-1)
 }
 const final=cash+units*a[ie].p,hold=a[ie].p/initial*(1-fee),max=Math.max(...a.slice(i0,ie+1).map(x=>x.p)),first=trades.find(t=>t.side==="sell");const falseExits=trades.filter(t=>t.side==="sell").filter(t=>{const j=a.findIndex(z=>z.d===t.date);return a.slice(j+1,Math.min(j+61,ie+1)).some(z=>z.p>t.peak)}).length;
 return {ret:(final-1)*100,hold:(hold-1)*100,excess:(final-hold)*100,mdd:mdd*100,capture:max>initial?(final-1)/(max/initial-1)*100:null,firstCapture:first&&max>initial?(first.price-initial)/(max-initial)*100:null,first:first?.date??"",firstPrice:first?.price??null,sells:trades.filter(t=>t.side==="sell").length,falseExits,exposure:days/(ie-i0+1),armed:ever,trades};
}

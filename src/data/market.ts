// DEMO DATA: fictional companies and invented values.
// API integration point: replace these exports with calls to your own backend (never put keys here).
export type Stock = { ticker:string; name:string; sector:string; price:number; change:number; about:string;
  metrics:{cap:string;pe:number;eps:number;roe:number;de:number;rev:number;profit:number};
  bull:string[]; bear:string[]; gaps:string[] }
export const stocks: Stock[] = [
 {ticker:'DEMOTECH',name:'Demo Infotech Ltd',sector:'IT services',price:1482,change:1.24,about:'Fictional software services exporter.',
  metrics:{cap:'₹42,000 Cr',pe:28,eps:52.9,roe:24,de:0.1,rev:12,profit:15},
  bull:['Revenue grew 12% and profit 15%','Debt-to-equity of 0.1 indicates little borrowing'],
  bear:['P/E of 28 leaves less room for disappointment','Export income is exposed to currency and client spending'],
  gaps:['Peer P/E is missing','Client concentration is not known','Only one growth period is shown']},
 {ticker:'DEMOPOWER',name:'Demo Power Grid Ltd',sector:'Utilities',price:312,change:-0.86,about:'Fictional electricity infrastructure company.',
  metrics:{cap:'₹18,500 Cr',pe:16,eps:19.5,roe:11,de:1.8,rev:7,profit:-4},
  bull:['Revenue grew 7%','P/E of 16 asks less for each rupee of earnings'],
  bear:['Profit fell 4% while revenue rose','Debt-to-equity of 1.8 raises interest-rate risk'],
  gaps:['Reason for the profit fall is unknown','Debt maturity schedule is missing','No cash-flow data']},
]
export const indices = [['NIFTY 50',24250,0.42],['SENSEX',79600,0.38],['BANK NIFTY',52100,-0.21]] as const
export const AS_OF = 'Illustrative snapshot, not a market timestamp'
const points = {'1D':12,'1W':7,'1M':22,'3M':36,'1Y':52}
export type Range = keyof typeof points
export const ranges = Object.keys(points) as Range[]
export const series = (base:number, r:Range) => Array.from({length:points[r]},(_,i)=>{
  const n = points[r]-1
  return { i:i+1, value: +(base*(1 + (Math.sin(i*1.7)*0.006) - (n-i)/n*0.0015*Math.sqrt(n))).toFixed(1) } })

import type {BusinessRow} from "@/lib/business/profile"
export const demoBusiness:BusinessRow={
 owner_id:"demo",business_name:"Maple Cafe",category:"Cafe",city:"Banga",custom_category:null,neighborhood:null,phone:null,public_address:null,country_code:"IN",currency:"INR",timezone:"Asia/Kolkata",
 products:["Coffee","Grilled sandwich","Brownie"].map((name,i)=>({id:String(i+1),name,pricePaise:[20000,18000,12000][i],unitCostPaise:[9000,8500,5500][i]})),
 featured_product_id:"1",goal:"attract first-time customers",audience:"Local students and office workers",custom_audience:null,channels:["Instagram","WhatsApp"],language:"English",tone:"Friendly",monthly_budget_paise:300000,budget_known:true,closed_weekdays:["Sunday"],completed_step:5,onboarding_completed:true,revision:1
}
export const demoToday=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Kolkata"}).format(new Date())
export function sample(today:string){
 const date=(i:number)=>new Date(Date.parse(today)-86400000*i).toISOString().slice(0,10)
 const rows=Array.from({length:30},(_,j)=>{
  const i=j+1,day=date(i),w=new Date(day).getUTCDay()
  const orders=w?[0,32,16,36,39,49,66][w]+(i*13+i*i)%11:0
  return {day,orders,revenue_paise:100*orders*(145+i*17%38),new_customers:w?Math.floor(orders/5)+i%4:0,spend_paise:w===5?60000:0,revision:1}
 })
 const campaigns=[0,1,2].map(i=>{
  const day=rows.filter(r=>new Date(r.day).getUTCDay()===5)[i].day
  return {id:["a127f63e","b336a831","c942ab12"][i]+"-0000-4000-8080-000000000001",owner_id:"demo",status:"Completed",draft:{
   headline:["Friday coffee break","Lunch at Maple","Brownie afternoon"][i],product:demoBusiness.products[i].name,channel:"Instagram",date:day,cta:"Visit Maple Cafe",audience:demoBusiness.audience,caption:"Take a break with us this Friday in Banga.",results:{views:920+i*320,enquiries:48+i*6,orders:14+i*3,revenue:[2800,3060,2400][i],costs:[1260,1445,1100][i],spend:600}}}
 })
 return {today,rows,campaigns,client_workspaces:[] as Record<string,unknown>[]}
}

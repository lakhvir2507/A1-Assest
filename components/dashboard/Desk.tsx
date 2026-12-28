"use client"
import {useState,useEffect,useRef,createContext,useContext,type ReactNode} from "react"
import {Plus,ArrowUpRight,LayoutDashboard,ChartNoAxesCombined,NotebookPen,Sparkles,Library,Image as Picture,Clapperboard,CalendarDays,MessagesSquare,PartyPopper,MapPin,ScanSearch,Users,Palette,Instagram,Store,UsersRound,Search,X,ChevronRight,ChevronDown,Send,ChartPie,FlaskConical,Contact,FileText,Newspaper,Coins,PenLine,PanelLeft, type LucideIcon} from "lucide-react"
import SignOutButton from "@/components/SignOutButton"
type Entry=[string,string,LucideIcon]
const groups:[string,Entry[]][]=[
 ["Business",[["overview","Overview",LayoutDashboard],["trends","Performance",ChartNoAxesCombined],["history","Daily log",NotebookPen]]],
 ["Campaigns",[["create","Campaign builder",Sparkles],["library","Saved campaigns",Library],["research","Trend research",Newspaper],["marketing","Campaign packs",FileText],["offers","A/B tests & QR",FlaskConical],["results","Results & reports",ChartPie]]],
 ["Creative studio",[["posters","Poster studio",Picture],["reels","Reel studio",Clapperboard],["brand","Brand kit",Palette]]],
 ["Plan & publish",[["calendar","Content calendar",CalendarDays],["festivals","Festival planner",PartyPopper],["publish","Social publishing",Send],["instagram","Instagram schedule",Instagram]]],
 ["Growth",[["reviews","Reviews & replies",MessagesSquare],["customers","Customers",Contact],["competitors","Competitor watch",ScanSearch],["google","Google profile",MapPin],["budget","Ad budget",Coins]]],
 ["Workspace",[["clients","Agency clients",Store],["team","Team access",UsersRound],["profile","Business profile",PenLine]]]
]
const entries=groups.flatMap(([group,items])=>items.map(([id,label,icon])=>({id,label,icon,group})))
export const workTabs=["calendar","competitors","google","budget","customers","brand","team","instagram","clients"]
const core=new Set(["overview","trends","history","create","library","results","posters","reels","calendar","profile"])
export const Composer=createContext<{range:7|30|90,setRange:(days:7|30|90)=>void,open:boolean,close:()=>void}>({range:30,setRange:()=>{},open:false,close:()=>{}})
export const PageContext=createContext("")
export const usePage=()=>useContext(PageContext)
export function Desk({name,city,owner,analytics,growth,tools,workspace,demo,agency=false}:{name:string;city:string;owner:string;analytics?:ReactNode;growth?:ReactNode;tools?:ReactNode;workspace:ReactNode;demo?:ReactNode;agency?:boolean}){
 const [range,setRange]=useState<7|30|90>(30)
 const [creating,setCreating]=useState(false)
 const [more,setMore]=useState(false)
 const [expanded,setExpanded]=useState<Record<string,boolean>>({})
 const initial=agency?"calendar":"overview"
 const [page,P]=useState(initial),[query,Q]=useState(""),[mobile,M]=useState(false),[compact,C]=useState(false)
 const [seen,S]=useState<string[]>([initial])
 const search=useRef<HTMLInputElement>(null),nav=useRef<HTMLElement>(null)
 const current=entries.find(x=>x.id===page)??entries[0]
 const href=(id:string)=>id==="profile"?"/business/edit":agency&&!workTabs.includes(id)?"/dashboard#"+id:"#"+id
 useEffect(()=>{
  function sync(){
   const key=location.hash.slice(1)
   if(key==="new"&&!agency){
    setCreating(true)
    history.replaceState(null,"","#create")
   }else if(key!=="create")setCreating(false)
   const value=demo&&["team","profile","instagram"].includes(key)?initial:key==="new"&&!agency?"create":entries.some(x=>x.id===key&&key!=="profile")&&(!agency||workTabs.includes(key))?key:initial
   const group = entries.find(entry => entry.id === value)?.group
   if (group) setExpanded(old => old[group] ? old : {...old,[group]:true})
   P(value);S(old=>old.includes(value)?old:[...old,value]);Q("");M(false)
   document.title=(entries.find(x=>x.id===value)?.label||"Overview")+" — LocalLift AI"
   requestAnimationFrame(()=>{window.scrollTo(0,0);nav.current?.querySelector('[aria-current]')?.scrollIntoView({block:"nearest"})})
  }
  function keys(e:KeyboardEvent){
   if(e.key==="Escape"){M(false);Q("")}
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){
    e.preventDefault();C(false);if(innerWidth<961)M(true);requestAnimationFrame(()=>search.current?.focus())
   }
  }
  sync();window.addEventListener("hashchange",sync);window.addEventListener("keydown",keys)
  return()=>{window.removeEventListener("hashchange",sync);window.removeEventListener("keydown",keys)}
 },[agency,initial])
 useEffect(()=>{if(!mobile)return;const old=document.body.style.overflow;document.body.style.overflow="hidden";return()=>{document.body.style.overflow=old}},[mobile])
 const show=(pages:string[],content:ReactNode)=>seen.some(p=>pages.includes(p))?<div hidden={!pages.includes(page)}>{content}</div>:null
 const matches=(id:string,label:string)=>!(demo&&["team","profile","instagram"].includes(id))&&(!query.trim()||(label+" "+id+" "+(({reels:"video voiceover wan",offers:"profit discount calculator",publish:"facebook whatsapp",reviews:"whatsapp",results:"pdf roi",create:"growth assistant weekly planner",customers:"follow ups reminders",posters:"image generator"} as Record<string,string>)[id]??"")).toLowerCase().includes(query.trim().toLowerCase()))
 return <Composer.Provider value={{range,setRange,open:creating&&page==="create",close:()=>setCreating(false)}}><PageContext.Provider value={page}><div className={"ll-shell desk"+(mobile?" expanded":"")+(compact?" compact":"")} data-view={page}>
 {mobile&&<button aria-label="Close navigation" className="shade" onClick={()=>M(false)}/>}
 <aside className="rail" id="desk-navigation">
 <div className="wordmark"><a href={href("overview")}><ArrowUpRight size={28} strokeWidth={2.6}/>LocalLift AI</a><button className="mobbtn" aria-label="Close menu" onClick={()=>M(false)}><X/></button></div>
 <a className="identity" href={href("clients")} onClick={()=>M(false)}><span>{name.trim()[0]}</span><div><strong>{name}</strong><small>{city||"My business"}</small></div><ChevronDown size={16}/></a>
 <label className="find"><Search size={16}/><input type="search" ref={search} placeholder="Find a tool" aria-label="Find a tool" value={query} onChange={e=>Q(e.target.value)} onKeyDown={e=>{if(e.key==="Enter")nav.current?.querySelector("a")?.click()}}/>{!query&&<kbd>Ctrl K</kbd>}</label>
 <nav aria-label="Dashboard" ref={nav}>
 {!query.trim() && <label className="toolMode">
   <input type="checkbox" checked={more} onChange={e=>setMore(e.target.checked)} />
   Show all tools
 </label>}
 {groups.map(([group,items],index)=>{
   const list=items.filter(([id,label])=>matches(id,label)&&(core.has(id)||more||query.trim()||page===id))
   if(!list.length)return null
   const collapsible=more && !query.trim()
   const open=!collapsible || (expanded[group] ?? current.group===group)
   const groupId=`desk-tools-${index}`
   return <section key={group}>
     <h2>{collapsible ? <button type="button" aria-expanded={open} aria-controls={groupId}
       onClick={()=>setExpanded(old=>({...old,[group]:!open}))}>
       {group}<ChevronDown size={14} aria-hidden="true"/>
     </button> : group}</h2>
     <div id={groupId} hidden={!open}>
       {list.map(([id,label,Icon])=><a key={id} aria-current={id===page?"page":undefined}
         href={href(id)} onClick={()=>{M(false);Q("");if(id===page)window.scrollTo(0,0)}}>
         <Icon size={17} strokeWidth={1.75} aria-hidden="true"/>{label}
       </a>)}
     </div>
   </section>
 })}
 {!entries.some(x=>matches(x.id,x.label))&&<p>No matching tools</p>}
 </nav>
 <footer><span>{owner.trim()[0]?.toUpperCase()}</span><div><strong>{owner}</strong><small>{demo?"Sample café":"Business owner"}</small></div>{demo?<a href="/" className="exitDemo">Home</a>:<SignOutButton className="logout"/>}</footer>
 </aside>
 <div className="deskBody">
 <header className="deskTop"><button type="button" aria-label="Toggle navigation" aria-controls="desk-navigation" onClick={()=>innerWidth<961?M(true):C(!compact)}><PanelLeft size={18}/></button><span>{current.group}</span><ChevronRight size={14}/><strong>{current.label}</strong>
 <a className="deskAction ll-btn ll-btn-ghost" href={agency?"/dashboard#new":"#new"} aria-haspopup="dialog"><Plus size={16} aria-hidden="true"/>Create campaign</a></header>
 <main className="deskContent">{demo}
 {!["overview","history","trends"].includes(page)&&<h1 className="deskTitle">{current.label}</h1>}
 {show(["overview","history","trends"],analytics)}
 {show(["create","library","research","posters","reels","publish"],growth)}
 {show(["marketing","reviews","festivals","results","offers"],tools)}
 {show(workTabs,workspace)}
 </main></div></div></PageContext.Provider></Composer.Provider>
}

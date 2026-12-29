import {useEffect,useRef,useState} from "react";
import {usePage} from "@/components/dashboard/Desk";

const steps = [
  ["overview",".ll-kpis","Read your sales","Compare revenue and orders. Switch between 7, 30 and 90 days to check a pattern."],
  ["overview",".ll-hero-banner","Find an opportunity","Look for a quiet weekday. Plan an offer from the banner or log more days if there is no clear pattern."],
  ["create",".gr-opp","Plan a campaign","Check the suggested day, choose an audience and open Why this campaign? to review the offer."],
  ["posters",".po-canvas","Create a poster","Explore the poster layouts. The tour uses the current draft and never generates images automatically."],
  ["results",".comparison","Check the outcome","Select a completed campaign. Compare sales with the same weekday a week earlier, then review tracked orders."]
];

export default function Tour(){
  const page=usePage();
  const [index,setIndex]=useState(-1);
  const launch=useRef<HTMLButtonElement>(null);
  const panel=useRef<HTMLElement>(null);
  const step=steps[index];
  function jump(n:number){
    const route=steps[n][0];
    if(location.hash!=="#"+route)location.hash=route;
    setIndex(n);
  }
  function end(){
    setIndex(-1);
    launch.current?.focus();
  }
  useEffect(()=>{
    if(!step)return;
    function dismiss(e:KeyboardEvent){
      if(e.key==="Escape"&&!document.querySelector("dialog[open]"))end();
    }
    function leave(){
      if(location.hash!=="#"+step[0])setIndex(-1);
    }
    window.addEventListener("keydown",dismiss);
    window.addEventListener("hashchange",leave);
    let target:HTMLElement|null=null;
    let attempts=0;
    const timer=setInterval(()=>{
      if(++attempts>40){clearInterval(timer);return;}
      if(page!==step[0])return;
      const el=document.querySelector<HTMLElement>(step[1]);
      if(!el?.getClientRects().length)return;
      target=el;
      el.classList.add("tourFocus");
      el.scrollIntoView({block:"center"});
      clearInterval(timer);
    },100);
    panel.current?.focus({preventScroll:true});
    return ()=>{
      clearInterval(timer);
      target?.classList.remove("tourFocus");
      window.removeEventListener("keydown",dismiss);
      window.removeEventListener("hashchange",leave);
    };
  },[page,step]);
  return <>
    <button ref={launch} type="button" onClick={()=>jump(0)}>Start tour</button>
    {step && <section className="demoTour" tabIndex={-1} aria-label="Guided tour" ref={panel}>
      <div aria-live="polite"><b>{index+1} / {steps.length} · {step[2]}</b><p>{step[3]}</p></div>
      <div className="demoLinks">
        <button onClick={end}>Exit tour</button>
        {index>0 && <button onClick={()=>jump(index-1)}>Back</button>}
        <button className="nextStep" onClick={()=>index===steps.length-1?end():jump(index+1)}>
          {index===steps.length-1?"Finish":"Next"}
        </button>
      </div>
    </section>}
  </>;
}

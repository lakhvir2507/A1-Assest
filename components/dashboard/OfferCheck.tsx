import {useState} from "react";
import {checkOffer} from "@/lib/opportunity";

type Product = {name:string; pricePaise:number; unitCostPaise:number|null};
const money = (value:number) => (value/100).toLocaleString("en-IN",{style:"currency",currency:"INR"});
const paise = (value:string) => /^\d+(?:\.\d{1,2})?$/.test(value) ? Math.round(Number(value)*100) : NaN;

export default function OfferCheck({product}:{product?:Product}) {
  const [discount,setDiscount] = useState("10");
  const [cost,setCost] = useState(product?.unitCostPaise == null ? "" : String(product.unitCostPaise / 100));
  const [spend,setSpend] = useState("0");
  const [regular,setRegular] = useState("0");
  if (!product || product.pricePaise <= 0) return null;
  const result = checkOffer(product.pricePaise, paise(cost), discount ? Number(discount) : NaN,
    paise(spend), regular ? Number(regular) : NaN);

  function field(label:string,value:string,change:(value:string)=>void,integer=false) {
    return <label>{label}<input inputMode={integer?"numeric":"decimal"} maxLength={10}
      placeholder="Enter amount" value={value} onKeyDown={e=>{if(e.key==="Enter")e.preventDefault()}}
      onChange={e=>{if((integer ? /^\d*$/ : /^\d*\.?\d{0,2}$/).test(e.target.value))change(e.target.value)}}/></label>;
  }

  return <details className="offerCheck">
    <summary>Check if a discount pays off</summary>
    <p>Try a scenario for {product.name} at {money(product.pricePaise)}. This won't change your offer or saved prices.</p>
    <div className="offerInputs">
      {field("Discount (%)",discount,setDiscount,true)}
      {field("Unit cost (₹)",cost,setCost)}
      {field("Ad spend (₹)",spend,setSpend)}
      {field("Regular orders",regular,setRegular,true)}
    </div>
    <div role="status" className="offerEstimate">
      {!result ? "Fill in all fields. Choose a discount from 0 to 100% and up to 100,000 regular orders." :
        result.extra === null ? <strong className="offerRisk">At {money(result.sale)}, each sale {result.margin===0?"only covers unit cost":"loses "+money(-result.margin)}. Try a smaller discount or a different item.</strong> :
        <><strong>{result.extra===0?"No upfront cost to recover":result.extra.toLocaleString("en-IN")+" extra "+(result.extra===1?"order":"orders")+" to break even"}</strong>
        <p>{money(result.sale)} per sale leaves {money(result.margin)} after unit cost. Recover {money(result.recovery)} in ad spend and discounts on regular orders.</p></>}
    </div>
    <p>Assumes one item per order. Regular orders are sales you would have made anyway. Excludes fixed costs.</p>
  </details>;
}

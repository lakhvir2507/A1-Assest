import Workspace from "./Workspace"
import type {BusinessRow} from "@/lib/business/profile"
export default function Agency({user,business}:{user:{id:string};business:BusinessRow|null}){
 const {WA_ENABLED,WA_OWNER_ID,WA_CLIENT_ID,WA_PHONE_ID,WA_TEMPLATE,WA_LANGUAGE,WA_TOKEN,SUPABASE_SECRET_KEY}=process.env
 const automation=WA_ENABLED==="yes"&&WA_OWNER_ID===user.id&&WA_CLIENT_ID&&WA_PHONE_ID&&WA_TEMPLATE&&WA_LANGUAGE&&WA_TOKEN&&SUPABASE_SECRET_KEY?{id:WA_CLIENT_ID,sender:WA_PHONE_ID,template:WA_TEMPLATE,language:WA_LANGUAGE}:undefined
 const {IG_ENABLED,IG_OWNER_ID,IG_CLIENT_ID,IG_ACCOUNT_ID,IG_USERNAME,IG_TOKEN}=process.env
 const instagram=IG_ENABLED==="yes"&&IG_OWNER_ID===user.id&&IG_CLIENT_ID&&IG_ACCOUNT_ID&&IG_USERNAME&&IG_TOKEN&&SUPABASE_SECRET_KEY?{id:IG_CLIENT_ID,account:IG_ACCOUNT_ID,username:IG_USERNAME}:undefined
 return <Workspace instagram={instagram} automation={automation} key={user.id} owner={user.id} name={business?.business_name||"My business"} city={business?.city||""} item={business?.products?.[0]?.name||""}/>
}



import {redirect} from "next/navigation"
import {getVerifiedUser} from "@/lib/supabase/server"
import {getBusinessRow} from "@/lib/business/service"
import "@fontsource-variable/inter/index.css"
import "../dashboard/dashboard.css"
import "../dashboard/polish.css"
import "../workspace/work.css"
import "../dashboard/desk.css"
import {Desk} from "@/components/dashboard/Desk"
import Agency from "../workspace/Agency"

export const dynamic="force-dynamic"
export default async function Page(){
 const user=await getVerifiedUser()
 if(!user)redirect("/login")
 const business=await getBusinessRow()
 return <Desk agency name={business?.business_name||"My business"} owner={user.user_metadata?.full_name||"Business owner"} city={business?.city||""} workspace={<Agency user={user} business={business}/>}/>
}

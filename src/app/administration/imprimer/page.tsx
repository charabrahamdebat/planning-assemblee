import {redirect} from "next/navigation";
import {createClient} from "@/lib/supabase/server";
import {formatFrenchDate,formatTime,ROLE_BY_KIND,ROLE_LABELS,type MeetingKind,type RoleKey} from "@/lib/planning";
import PrintPlanningButton from "@/components/PrintPlanningButton";
import AssemblyLogo from "@/components/AssemblyLogo";

export const dynamic="force-dynamic";
type Meeting={id:string;meeting_date:string;meeting_kind:MeetingKind;starts_at:string;ends_at:string;ends_next_day:boolean;cancelled:boolean};
type Assignment={meeting_id:string;role_key:RoleKey;member_id:string|null;status:string};
type Member={id:string;full_name:string;country:string|null};

export default async function PlanningImprimable({searchParams}:{searchParams:Promise<{mois?:string}>}){
 const params=await searchParams;
 const mois=params.mois;
 if(!mois||!/^\d{4}-(0[1-9]|1[0-2])$/.test(mois))redirect("/administration");
 const db=await createClient();
 const {data:{user},error:authError}=await db.auth.getUser();
 if(authError||!user)redirect("/connexion");
 const {data:role,error:roleError}=await db.from("app_admins").select("user_id").eq("user_id",user.id).maybeSingle();
 if(roleError||!role)redirect("/connexion?erreur=acces");

 const {data:plan,error:planError}=await db.from("monthly_plans")
  .select("id,month_start").eq("month_start",mois+"-01").maybeSingle();
 if(planError)throw new Error("Impossible de charger le planning");
 const {data:meetings,error:meetingError}=plan
  ?await db.from("meetings").select("id,meeting_date,meeting_kind,starts_at,ends_at,ends_next_day,cancelled")
    .eq("plan_id",plan.id).order("meeting_date")
  :{data:[],error:null};
 if(meetingError)throw new Error("Impossible de charger les réunions");
 const events=(meetings??[]) as Meeting[];
 const ids=events.map(item=>item.id);
 const {data:assignments,error:assignmentError}=ids.length
  ?await db.from("assignments").select("meeting_id,role_key,member_id,status").in("meeting_id",ids)
  :{data:[],error:null};
 if(assignmentError)throw new Error("Impossible de charger les responsabilités");
 const rows=(assignments??[]) as Assignment[];
 const memberIds=[...new Set(rows.flatMap(a=>a.member_id?[a.member_id]:[]))];
 const {data:members,error:membersError}=memberIds.length
  ?await db.from("members").select("id,full_name,country").in("id",memberIds)
  :{data:[],error:null};
 if(membersError)throw new Error("Impossible de charger les intervenants");
 const memberById=new Map(((members??[]) as Member[]).map(x=>[x.id,x]));
 const assignmentMap=new Map(rows.map(a=>[a.meeting_id+":"+a.role_key,a]));
 const pending=rows.filter(a=>a.status!=="confirmed").length;
 const moisLong=new Intl.DateTimeFormat("fr-FR",{month:"long",year:"numeric",timeZone:"UTC"})
  .format(new Date(mois+"-01T12:00:00Z"));
 const group=(kind:MeetingKind)=>events.filter(e=>e.meeting_kind===kind);
 const person=(meeting:Meeting,key:RoleKey)=>{
  const a=assignmentMap.get(meeting.id+":"+key);
  const member=a?.member_id?memberById.get(a.member_id):null;
  if(meeting.cancelled)return <span className="print-muted">Annulé</span>;
  if(!member)return <span className="print-empty">À attribuer</span>;
  return <><strong>{member.full_name}</strong>{member.country&&<small>{member.country}</small>}
    {a?.status==="pending"&&<em>À confirmer</em>}
    {a?.status==="change_requested"&&<em>Modification demandée</em>}
  </>;
 };
 const section=(kind:MeetingKind,title:string,subtitle:string)=> <section className="print-section">
  <div className="print-section-head"><h2>{title}</h2><p>{subtitle}</p></div>
  <table className="print-table"><thead><tr>
   <th scope="col">Date et horaires</th>
   {ROLE_BY_KIND[kind].map(role=><th key={role} scope="col">{ROLE_LABELS[role]}</th>)}
  </tr></thead><tbody>
   {group(kind).map(e=><tr key={e.id}>
    <th scope="row">{formatFrenchDate(e.meeting_date)}<small>{formatTime(e.starts_at)} – {formatTime(e.ends_at)}{e.ends_next_day?" (samedi)":""}</small></th>
    {ROLE_BY_KIND[kind].map(role=><td key={role}>{person(e,role)}</td>)}
   </tr>)}
   {group(kind).length===0&&<tr><td colSpan={5}>Aucune réunion prévue pour ce mois.</td></tr>}
  </tbody></table>
 </section>;
 return <main className="print-page">
  <div className="print-toolbar">
   <a className="print-back" href="/administration">Retour à l'administration</a>
   <PrintPlanningButton/>
  </div>
  <header className="print-header">
   <AssemblyLogo className="print-logo"/>
   <div><p className="print-kicker">Planning Assemblée</p>
    <h1>FOI VICTORIEUSE</h1>
    <p>Programme des cultes · <span className="print-month">{moisLong}</span></p>
   </div>
  </header>
  {pending>0&&<p className="print-warning">Planning provisoire : certaines responsabilités restent à attribuer ou à confirmer. Les noms et horaires peuvent encore changer.</p>}
  {events.length===0
    ?<p>Aucun planning disponible pour {moisLong}. Retourne dans l'administration pour générer le mois.</p>
    :<>
     {section("friday","Vendredi · Réunion de prière","22h00 – 01h00 (samedi), heure de France")}
     {section("sunday","Dimanche · Culte","16h00 – 18h00, heure de France")}
    </>
  }
  <footer className="print-footer">Planning Assemblée — FOI VICTORIEUSE · Horaires de France · Document généré depuis l'espace administrateur.</footer>
 </main>;
}

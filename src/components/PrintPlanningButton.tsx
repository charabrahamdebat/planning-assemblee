"use client";
export default function PrintPlanningButton(){
 return <button type="button" className="print-action" onClick={()=>window.print()}>Imprimer / Enregistrer en PDF</button>;
}

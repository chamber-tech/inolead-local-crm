import { Download } from "lucide-react";
import type { ConversationItem } from "../../types/conversation";

export function ConversationBulkActions({ items }: { items: ConversationItem[] }) {
  const exportCsv=()=>{const rows=[["Lead","Company","State","Next action"],...items.map(item=>[item.name,item.accountName||item.company||"",item.conversationState,item.nextAction])];const csv=rows.map(row=>row.map(value=>`"${String(value).replace(/"/g,'""')}"`).join(",")).join("\n");const link=document.createElement("a");link.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));link.download="conversation-summary.csv";link.click();URL.revokeObjectURL(link.href);};
  return <button onClick={exportCsv} title="Export the filtered summary only"><Download size={15}/> Export summary</button>;
}

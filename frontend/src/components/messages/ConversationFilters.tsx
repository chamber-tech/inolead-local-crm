import { Search } from "lucide-react";

export function ConversationFilters({ search, onSearch, channel, onChannel }: { search: string; onSearch: (value: string) => void; channel: string; onChannel: (value: string) => void }) {
  return <div className="conversationFilters">
    <label><Search size={15}/><input value={search} onChange={(event)=>onSearch(event.target.value)} placeholder="Search conversations"/></label>
    <select value={channel} onChange={(event)=>onChannel(event.target.value)} aria-label="Filter by channel">
      <option value="all">All channels</option><option value="linkedin">LinkedIn</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option>
    </select>
  </div>;
}

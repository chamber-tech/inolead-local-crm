export function ConversationFilters({ channel, onChannel }: { channel: string; onChannel: (value: string) => void }) {
  return <div className="conversationFilters">
    <select value={channel} onChange={(event)=>onChannel(event.target.value)} aria-label="Filter by channel">
      <option value="all">All channels</option><option value="linkedin">LinkedIn</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option>
    </select>
  </div>;
}

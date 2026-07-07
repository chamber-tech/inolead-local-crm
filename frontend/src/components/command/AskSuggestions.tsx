const suggestions = [
  "What should I do today?",
  "Show leads that need follow-up.",
  "Show replies that need a response.",
  "Which meetings need prep?",
  "Which companies are missing B3?",
  "Which proposals are waiting for review?",
  "Show failed automation runs.",
  "Show Google integration issues."
];

export function AskSuggestions({ onPick }: { onPick: (query: string) => void }) {
  return <div className="askSuggestions">
    {suggestions.map((item) => <button key={item} onClick={() => onPick(item)}>{item}</button>)}
  </div>;
}

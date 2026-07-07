import { FileCheck2, FileUp, LoaderCircle, RotateCcw } from "lucide-react";
import type { DuplicateCheck } from "../../types/automation";

export function PdfUploadCard({ file, checking, error, duplicate, onFile, onClear, onOpenDuplicate, onStart, busy }: {
  file: File | null;
  checking: boolean;
  error: string;
  duplicate: DuplicateCheck | null;
  onFile: (file: File | null) => void;
  onClear: () => void;
  onOpenDuplicate: (id: number) => void;
  onStart: () => void;
  busy: boolean;
}) {
  return <section className="automationUploadCard">
    <div className="automationUploadCopy">
      <span className="automationFeatureIcon"><FileUp size={22} /></span>
      <div><span className="uiEyebrow">New lead intelligence</span><h2>Import a lead PDF</h2><p>Validate the file and check for an existing lead before any intelligence is generated.</p></div>
    </div>
    <label className="automationDropzone">
      <input type="file" accept="application/pdf,.pdf" onChange={(event) => onFile(event.target.files?.[0] || null)} />
      {file ? <><FileCheck2 size={24} /><strong>{file.name}</strong><span>{formatBytes(file.size)}</span></> : <><FileUp size={24} /><strong>Choose a PDF profile</strong><span>PDF only, up to 20 MB</span></>}
    </label>
    {checking && <div className="automationInlineStatus"><LoaderCircle className="spin" size={16} /> Checking for duplicates...</div>}
    {error && <div className="automationInlineStatus error" role="alert">{error}</div>}
    {duplicate?.duplicate && <div className="duplicateGuard" role="alert">
      <div><strong>Lead already exists</strong><p>No automation was started. Open the existing record or choose another PDF.</p></div>
      <div className="automationButtonRow">
        {duplicate.duplicates?.slice(0, 2).map((item) => item.lead.id && <button key={item.lead.id} onClick={() => onOpenDuplicate(Number(item.lead.id))}>Open {item.lead.name}</button>)}
        <button onClick={onClear}><RotateCcw size={15} /> Choose another</button>
      </div>
    </div>}
    <div className="automationButtonRow end">
      {file && !duplicate?.duplicate && <button onClick={onClear}>Clear</button>}
      <button className="primary" onClick={onStart} disabled={!file || checking || busy || Boolean(error) || Boolean(duplicate?.duplicate)}>
        {busy ? <LoaderCircle className="spin" size={16} /> : <SparklesIcon />} Extract lead intelligence
      </button>
    </div>
  </section>;
}

function SparklesIcon() { return <span aria-hidden="true">AI</span>; }
function formatBytes(bytes: number) { return bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`; }

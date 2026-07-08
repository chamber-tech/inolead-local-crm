import { SideDrawer } from "../ui";
import type { ContentQualityResult } from "../../types/contentQuality";
import { ContentQualityPanel } from "./ContentQualityPanel";

export function ContentQualityDrawer({ open, onClose, quality, busy, checking, aiRunning, missingContext, localError, localNotice, onCheck, onAiReview, onApproveWarning }: { open:boolean;onClose:()=>void;quality?:ContentQualityResult|null;busy?:boolean;checking?:boolean;aiRunning?:boolean;missingContext?:string;localError?:string;localNotice?:string;onCheck:()=>void;onAiReview:()=>void;onApproveWarning:()=>void }) {
  return <SideDrawer open={open} onClose={onClose} title="Content quality" summary="Review only · never rewrites or sends content"><ContentQualityPanel quality={quality} busy={busy} checking={checking} aiRunning={aiRunning} missingContext={missingContext} localError={localError} localNotice={localNotice} onCheck={onCheck} onAiReview={onAiReview} onApproveWarning={onApproveWarning}/></SideDrawer>;
}

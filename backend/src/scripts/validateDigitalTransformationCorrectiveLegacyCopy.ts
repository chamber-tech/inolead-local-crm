import { runDigitalTransformationCorrectiveLegacyCopyValidation } from "./digitalTransformationCorrectiveLegacyCopyValidation";

async function main(){
  const args=process.argv.slice(2);const index=args.indexOf("--source-db");const sourceDb=index>=0?String(args[index+1]||""):"";
  try{const result=await runDigitalTransformationCorrectiveLegacyCopyValidation({sourceDb});process.stdout.write(`${JSON.stringify(result,null,2)}\n`);if(result.status==="FAIL")process.exitCode=1;}
  catch(error){const code=error&&typeof error==="object"&&"code" in error?String(error.code):"VALIDATION_FAILED";process.stdout.write(`${JSON.stringify({status:"FAIL",error:{code,message:"Corrective legacy-copy validation failed safely; no source path or record content was emitted."}},null,2)}\n`);process.exitCode=1;}
}
void main();

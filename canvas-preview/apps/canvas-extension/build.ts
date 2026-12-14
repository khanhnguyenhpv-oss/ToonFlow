import {join} from "node:path";
const base=import.meta.dirname;
const result=await Bun.build({entrypoints:[join(base,"canvas.ts")],target:"browser",format:"iife",outdir:join(base,"dist")});
if(!result.success) throw new AggregateError(result.logs);
for(const name of ["manifest.json","launch.js","canvas.html","canvas.css","README.txt"])
 await Bun.write(join(base,"dist",name),Bun.file(join(base,name)));

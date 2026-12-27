import {readFile} from 'node:fs/promises';
import {parseCsv,writeCsv} from './csv.ts';
export const fields=['entityId','name','email','joinedDate','balanceCents'] as const;
export type Field=typeof fields[number];
export type Mapping=Record<Field,string>;
export type Notes={provenance:string;sources:Record<string,{evidenceId:string;snapshotOrder:number;identityNamespace:string;mapping:Mapping;amountUnit?:string;amountUnitColumn?:string;dateOrder?:string;dateOrderColumn?:string;dateOrders?:Record<string,string>;recordIdColumn?:string;meaning:string}>};
export type Decisions={provenance:string;choices:Record<string,{value:string;reason:string}>};
export type Source={file:string;headers:string[];records:{ref:string;recordId:string;record:number;line:number;raw:Record<string,string>}[]};
export type Converted={ref:string;file:string;record:number;line:number;recordId:string;raw:Record<string,string>;order:number;values:{entityId:string;name:string;email:string;joinedDate:string|null;balanceCents:number|null};issues:string[];extras:Record<string,string>;lineage:Record<string,{before:string;after:unknown;rule:string;evidence:string}>};
export const noDecisions:Decisions={provenance:'No decisions supplied',choices:{}};
export async function load(){
 const notes:Notes=JSON.parse(await readFile(new URL('./fixtures/source-notes.json',import.meta.url),'utf8'));
 const sources:Source[]=[];
 for(const file of ['a.csv','b.csv']){
  const records=parseCsv(await readFile(new URL(`./fixtures/${file}`,import.meta.url),'utf8')),headers=records.shift()!.values;
  if(new Set(headers).size!==headers.length)throw Error('Duplicate source columns');
  sources.push({file,headers,records:records.map((row,i)=>{
   if(row.values.length!==headers.length)throw Error(`Wrong column count: ${file}:${row.line}`);
   const raw=Object.fromEntries(headers.map((h,index)=>[h,row.values[index]])),idColumn=notes.sources[file].recordIdColumn;
   return {ref:`${file}:record:${i+1}`,recordId:idColumn?raw[idColumn]:String(i+1),record:i+1,line:row.line,raw};
  })});
 }
 return {sources,notes};
}
export function profile(sources:Source[]){return sources.map(s=>({file:s.file,rows:s.records.length,columns:s.headers.map(column=>{const values=s.records.map(r=>r.raw[column]);return {column,missing:values.filter(v=>v.trim()==='').length,zeroStrings:values.filter(v=>v.trim()==='0').length,observedFormats:[...new Set(values.map(v=>!v.trim()?'blank':/^-?\d+$/.test(v)?'integer-text':/^-?\d+\.\d+$/.test(v)?'decimal-text':/^\d{4}-\d{2}-\d{2}$/.test(v)?'ISO-shaped-date':/^\d{2}\/\d{2}\/\d{4}$/.test(v)?'slash-date-text':'text'))],sample:values.slice(0,3)};})}));}
export function validateMapping(source:Source,notes:Notes,mapping:Mapping){
 if(Object.keys(mapping).length!==fields.length||fields.some(f=>typeof mapping[f]!=='string'||!source.headers.includes(mapping[f])))throw Error('Every canonical field requires an existing source column');
 if(fields.some(f=>mapping[f]!==notes.sources[source.file].mapping[f]))throw Error('Mapping conflicts with the explicit source-owner notes; do not treat export-local row IDs as customer IDs');
 return {file:source.file,mapping,evidence:notes.sources[source.file].evidenceId,unmapped:source.headers.filter(h=>!Object.values(mapping).includes(h)),policy:'Retain unmapped columns in per-row extras and original source data'};
}
function money(raw:string,unit:string|undefined){
 if(!raw.trim())return {value:null,issue:'missing-amount'};
 if(!['cents','USD'].includes(unit??''))return {value:null,issue:'unknown-amount-unit'};
 const match=/^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(raw.trim());if(!match||(unit==='cents'&&match[3]))return {value:null,issue:'invalid-amount'};
 const value=(BigInt(match[2])*(unit==='USD'?100n:1n)+(unit==='USD'?BigInt((match[3]??'').padEnd(2,'0')||'0'):0n))*(match[1]? -1n:1n);
 if(value>BigInt(Number.MAX_SAFE_INTEGER)||value<BigInt(Number.MIN_SAFE_INTEGER))return {value:null,issue:'amount-out-of-range'};
 return {value:Number(value),issue:null};
}
function date(raw:string,order:string|undefined){
 const value=raw.trim();if(!value)return {value:null,issue:'missing-date'};
 let iso=value;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value)){
  const match=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);if(!match)return {value:null,issue:'invalid-date'};
  if(order!=='DMY'&&order!=='MDY')return {value:null,issue:'ambiguous-date-order'};
  iso=order==='DMY'?`${match[3]}-${match[2]}-${match[1]}`:`${match[3]}-${match[1]}-${match[2]}`;
 }
 const parsed=new Date(iso+'T00:00:00.000Z');if(Number.isNaN(parsed.valueOf())||parsed.toISOString().slice(0,10)!==iso)return {value:null,issue:'invalid-date'};
 return {value:iso,issue:null};
}
export function transform(sources:Source[],notes:Notes,mappings:Record<string,Mapping>,decisions:Decisions=noDecisions):Converted[]{
 return sources.flatMap(source=>{
  const mapping=mappings[source.file];if(!mapping)throw Error(`No accepted mapping for ${source.file}`);validateMapping(source,notes,mapping);
  const n=notes.sources[source.file];
  return source.records.map(row=>{
   const raw=row.raw,prefix=`${source.file}:${row.recordId}`,dateChoice=decisions.choices[prefix+':date'],unitChoice=decisions.choices[prefix+':unit'];
   if(dateChoice&&(!['DMY','MDY','ISO'].includes(dateChoice.value)||!dateChoice.reason.trim()))throw Error('Invalid explicit date decision');
   if(unitChoice&&(!['USD','cents'].includes(unitChoice.value)||!unitChoice.reason.trim()))throw Error('Invalid explicit unit decision');
   const order=dateChoice?.value??n.dateOrder??n.dateOrders?.[raw[n.dateOrderColumn??'']],unit=unitChoice?.value??n.amountUnit??raw[n.amountUnitColumn??''];
   const joined=date(raw[mapping.joinedDate],order),balance=money(raw[mapping.balanceCents],unit);
   const values={entityId:raw[mapping.entityId].trim(),name:raw[mapping.name].trim(),email:raw[mapping.email].trim().toLowerCase(),joinedDate:joined.value,balanceCents:balance.value};
   const issues=[!values.entityId?'missing-global-identity':null,!values.name?'missing-name':null,!values.email?'missing-email':null,joined.issue,balance.issue].filter((v):v is string=>Boolean(v));
   const lineage=Object.fromEntries(fields.map(field=>[field,{before:raw[mapping[field]],after:values[field],rule:field==='balanceCents'?`convert-${unit??'unknown'}-to-integer-cents`:field==='joinedDate'?`parse-date-${order??'unknown'}`:field==='email'?'trim-and-lowercase':'trim',evidence:field==='balanceCents'&&unitChoice?`${decisions.provenance}: ${unitChoice.reason}`:field==='joinedDate'&&dateChoice?`${decisions.provenance}: ${dateChoice.reason}`:n.evidenceId}]));
   return {...row,file:source.file,order:n.snapshotOrder,values,issues,extras:Object.fromEntries(source.headers.filter(h=>!Object.values(mapping).includes(h)).map(h=>[h,raw[h]])),lineage};
  });
 });
}
export function proposals(rows:Converted[]){
 const pairs:{left:string;right:string;classification:string;evidence:string}[]=[];
 for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
  const a=rows[i],b=rows[j],x=a.values,y=b.values;
  if(a.file===b.file&&JSON.stringify(a.raw)===JSON.stringify(b.raw))pairs.push({left:a.ref,right:b.ref,classification:'exact-duplicate',evidence:'All original cells match within one source.'});
  else if(x.entityId&&x.entityId===y.entityId&&x.email===y.email)pairs.push({left:a.ref,right:b.ref,classification:'confirmed-identity',evidence:'Documented shared global customer ID and normalized email agree; field conflicts still require review.'});
  else if(x.entityId&&y.entityId&&x.entityId!==y.entityId&&x.name===y.name)pairs.push({left:a.ref,right:b.ref,classification:'distinct-entities',evidence:'Shared name does not override different global IDs.'});
  else if(x.email&&x.email===y.email&&(!x.entityId||!y.entityId))pairs.push({left:a.ref,right:b.ref,classification:'likely-match-review',evidence:'Email agrees but a global identity is missing; do not merge automatically.'});
 }
 return pairs;
}
export function questions(rows:Converted[]){return rows.flatMap(r=>r.issues.map(issue=>({ref:r.ref,key:`${r.file}:${r.recordId}:${issue==='ambiguous-date-order'?'date':issue==='unknown-amount-unit'?'unit':'source-correction'}`,issue,raw:r.raw,question:issue==='ambiguous-date-order'?'Is this slash date DMY or MDY?':issue==='unknown-amount-unit'?'Is the amount in USD major units or cents?':`Supply source evidence to resolve ${issue}; no value has been guessed.`})));}
export type ExportRow={entityId:string;name:string;email:string;joinedDate:string;balanceCents:number;aliases:string[];sourceRefs:string[];representative:string};
export type Disposition={ref:string;kind:'exported'|'merged'|'quarantined';entityId:string|null;reason:string};
export type Result={rows:ExportRow[];dispositions:Disposition[]};
export function materialize(input:Converted[]):Result{
 const rows:ExportRow[]=[],dispositions:Disposition[]=[];
 const groups=new Map<string,Converted[]>();
 for(const row of input){const id=row.values.entityId;if(!id){dispositions.push({ref:row.ref,kind:'quarantined',entityId:null,reason:row.issues.join(', ')});continue;}groups.set(id,[...(groups.get(id)??[]),row]);}
 for(const [id,group] of groups){
  const conflicts=['email','joinedDate','balanceCents'].filter(field=>new Set(group.map(r=>r.values[field as keyof Converted['values']])).size>1);
  if(group.some(r=>r.issues.length)||conflicts.length){for(const r of group)dispositions.push({ref:r.ref,kind:'quarantined',entityId:id,reason:[...r.issues,...(conflicts.length?[`Conflicting ${conflicts.join(', ')} in identity group`]:[]),...(group.some(r=>r.issues.length)&&!r.issues.length?['Other observation in identity group needs review']:[])].join('; ')});continue;}
  const sorted=[...group].sort((a,b)=>b.order-a.order||a.record-b.record),chosen=sorted[0];
  rows.push({...chosen.values,joinedDate:chosen.values.joinedDate!,balanceCents:chosen.values.balanceCents!,aliases:[...new Set(group.map(r=>r.values.name))],sourceRefs:group.map(r=>r.ref),representative:chosen.ref});
  for(const r of group){const prior=group.find(p=>p!==r&&p.file===r.file&&p.record<r.record&&JSON.stringify(p.raw)===JSON.stringify(r.raw));dispositions.push({ref:r.ref,kind:r===chosen?'exported':'merged',entityId:id,reason:r===chosen?'Latest documented snapshot name; identity, date and balance agree':prior?`Exact duplicate of ${prior.ref}`:'Shared global ID and email; date and balance agree'});}
 }
 return {rows,dispositions};
}
export function reconcile(input:Converted[],result:Result){
 const errors:string[]=[],refs=new Set(input.map(r=>r.ref)),byRef=new Map(input.map(r=>[r.ref,r]));
 if(refs.size!==input.length)errors.push('Duplicate input references');
 if(result.dispositions.length!==input.length||new Set(result.dispositions.map(d=>d.ref)).size!==input.length||result.dispositions.some(d=>!refs.has(d.ref)))errors.push('Each source row must have exactly one disposition');
 const expected=materialize(input);
 if(JSON.stringify(result)!==JSON.stringify(expected))errors.push('Export or dispositions differ from independently rebuilt transformation');
 if(new Set(result.rows.map(r=>r.entityId)).size!==result.rows.length)errors.push('Duplicate exported identity');
 const count=(kind:Disposition['kind'])=>result.dispositions.filter(d=>d.kind===kind).length;
 const sum=(values:(number|null)[])=>values.reduce<bigint>((total,v)=>total+BigInt(v??0),0n).toString();
 const knownInput=sum(input.map(r=>r.values.balanceCents)),exported=sum(result.rows.map(r=>r.balanceCents));
 const forKind=(kind:Disposition['kind'])=>sum(result.dispositions.filter(d=>d.kind===kind).map(d=>byRef.get(d.ref)?.values.balanceCents??null));
 const merged=forKind('merged'),quarantined=forKind('quarantined');
 if(BigInt(knownInput)!==BigInt(exported)+BigInt(merged)+BigInt(quarantined))errors.push('Known amount accounting does not balance');
 if(result.rows.length+count('merged')+count('quarantined')!==input.length)errors.push('Record accounting does not balance');
 return {passed:errors.length===0,errors,counts:{original:input.length,exported:result.rows.length,merged:count('merged'),quarantined:count('quarantined'),unknownAmounts:input.filter(r=>r.values.balanceCents===null).length},knownSnapshotAmountsCents:{input:knownInput,exported,merged,quarantined},meaning:'Row-accounting totals across snapshots, not additive revenue. Unknown amounts are counted separately, never asserted to be zero.'};
}
export function exportCsv(result:Result){return writeCsv([['entityId','name','email','joinedDate','balanceCents','sourceRefs'],...result.rows.map(r=>[r.entityId,r.name,r.email,r.joinedDate,r.balanceCents,JSON.stringify(r.sourceRefs)])]);}
export function preview(rows:Converted[]){return rows.map(r=>({ref:r.ref,sourceFile:r.file,sourceLine:r.line,before:r.raw,after:r.values,extras:r.extras,issues:r.issues,lineage:r.lineage}));}

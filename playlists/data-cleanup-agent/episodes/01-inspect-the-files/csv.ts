export type CsvRecord={values:string[];line:number};
export function parseCsv(text:string):CsvRecord[]{
 const records:CsvRecord[]=[],row:string[]=[];let field='',quoted=false,closed=false,line=1,start=1;
 const pushField=()=>{row.push(field);field='';closed=false;};
 const pushRow=()=>{pushField();records.push({values:row.splice(0),line:start});start=line+1;};
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else{field+=c;if(c==='\n')line++;}continue;}
  if(c==='"'){if(field||closed)throw Error(`Unexpected quote at line ${line}`);quoted=true;continue;}
  if(c===','){pushField();continue;}
  if(c==='\r'||c==='\n'){if(c==='\r'&&text[i+1]==='\n')i++;pushRow();line++;start=line;continue;}
  if(closed)throw Error(`Unexpected text after quote at line ${line}`);field+=c;
 }
 if(quoted)throw Error('Unterminated CSV quote');
 if(field||row.length||closed){pushField();records.push({values:row.splice(0),line:start});}
 return records;
}
export function writeCsv(rows:(string|number)[][]){return rows.map(row=>row.map(value=>{const s=String(value);return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;}).join(',')).join('\n')+'\n';}

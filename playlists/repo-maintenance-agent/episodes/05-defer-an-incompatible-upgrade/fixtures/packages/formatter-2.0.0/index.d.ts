export type Row = {name:string;note:string|null};
export declare function createFormatter(options?:{nullValue?:string}):{format(rows:Row[]):string};

import {header} from '@rtfm-fixture/labels';
export function createFormatter(options={}) { return {format(rows) { return [header(),...rows.map(row=>row.name+'\t'+(row.note??options.nullValue??'NULL'))].join('\n'); }}; }

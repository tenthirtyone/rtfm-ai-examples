import {header} from '@rtfm-fixture/labels';
export function renderRows(rows) { return [header(),...rows.map(row=>row.name+'\t'+(row.note??''))].join('\n'); }

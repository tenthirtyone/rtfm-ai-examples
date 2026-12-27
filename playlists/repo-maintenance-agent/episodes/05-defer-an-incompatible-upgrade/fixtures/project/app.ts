import {renderRows} from '@rtfm-fixture/formatter';
export function report(rows: Array<{name:string;note:string|null}>): string {
  return renderRows(rows);
}

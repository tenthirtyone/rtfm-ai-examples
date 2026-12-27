# Formatter 2 migration (fictional package)

API-1: renderRows(rows) is replaced by createFormatter(options).format(rows).

NULL-1: Version 2 represents null cells as the literal NULL by default.
To retain version 1 output, configure createFormatter({nullValue: ''}).

WEB-1: Users of the optional browser widget must rename the widget CSS class.
This application imports no widget and has no CSS; do not add that migration.

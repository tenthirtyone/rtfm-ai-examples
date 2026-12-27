# Inventory contract

The executor calls GET `/api2/json/nodes` and GET `/api2/json/cluster/resources?type=vm` using a dedicated configured token. The client unwraps the `data` envelope and validates consumed fields. Inventory is limited to token visibility. Errors remain errors, rather than being converted into an empty lab.

Credentials and HTTPS trust are application configuration; they never belong in the tool arguments or skill text. A skill cannot register arbitrary executable code. This lesson's dispatcher only implements `proxmox_inventory` with an empty object as its arguments.

Descriptions, if present in the resource response, are included as data. Their presence is not guaranteed by every API endpoint/version. The attack demonstration supplies one in a synthetic response; no additional live endpoint is inferred.

Reference: https://github.com/proxmox/pve-docs/blob/master/pveum.adoc

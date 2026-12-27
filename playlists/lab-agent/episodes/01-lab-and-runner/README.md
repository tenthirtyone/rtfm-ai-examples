# Build an AI lab manager: start with the lab

Companion to [Lab Agent 01, issue #4](https://github.com/tenthirtyone/rtfm_ai/issues/4). This is a self-contained teaching implementation of the planned chapter, not a snapshot of the broader Atlas application. Offline code is verified; template creation, runner deployment and video production are pending.

## Run the example

Use Node 24 or newer; no npm dependencies are needed.

```sh
npm run demo
npm test
npm run runner
```

The demo uses a **fictional** host with 12 physical cores, 20 logical CPUs, 32 GiB available memory and 120 GiB available disk. It admits a 2-vCPU / 4-GiB / 24-GiB runner, budgeting separately for the template, a full clone and reserves. It then rejects an insufficient-memory case. It does not query or change Proxmox. `runner` prints the machine actually running the CLI; running it on your workstation does not prove a runner VM exists.

## Inspect before allocating

On the intended Proxmox node, use your existing trusted administrative connection to collect current evidence:

```sh
hostname
pveversion -v
lscpu
free -m
pvesh get /cluster/resources --type vm --output-format json
pvesm status
ip -br link
qm help create
qm help set
qm help clone
qm help resize
```

Record CPU topology, the `available` memory column, storage availability and whether the desired bridge is active. Include **all cluster VM/container IDs**, including stopped guests and templates, when checking ID availability. Check the selected storage supports VM disks. Do not infer empty inventory or free capacity from an old planning document. Account for outstanding allocations and concurrent operators separately; this lesson does not reserve resources.

Copy the fixture files into ignored local data:

```sh
mkdir -p data
cp fixtures/config.json data/config.json
cp fixtures/inventory.json data/inventory.json
```

Replace every example value with your observed configuration. Set `kind` to describe the real evidence and `capturedAt` to its actual UTC collection time. Record storage in GiB and memory in MiB. Set `templateDiskGiB` from the image's virtual size, rounded up; the runner disk must be at least as large. A fixed reserve is a teaching policy, not a substitute for measuring thin-pool metadata, existing commitments, backups or storage performance. `ip=dhcp` is an explicit choice: verify that DHCP works on the selected guest network. A host's DHCP lease does not prove that it does.

```sh
node cli.ts preview data/config.json data/inventory.json
```

Preview requires observations no more than five minutes old. It prints commands, never executes them. It rejects conflicting IDs, missing configuration, insufficient capacity and a different node. A passing check does not prove the source observations are accurate or prevent a race with another operator.

## Prepare a verified cloud image

Choose a supported Linux cloud-init image from its distribution's official publisher. Record its exact version, URL, published checksum and how you authenticated the checksum/signature using that publisher's instructions. Do not trust a checksum downloaded from an unrelated mirror. Save the file on the Proxmox host and inspect its virtual size:

```sh
qemu-img info /absolute/path/to/verified-cloud-image.qcow2
node cli.ts verify-image /absolute/path/to/verified-cloud-image.qcow2 EXPECTED_SHA256
```

Run the Node checksum command wherever both this CLI and the image are available, or use the host's checksum utility. Replace `EXPECTED_SHA256` with the authenticated publisher digest. The all-zero fixture value is a placeholder, not a published image hash. The checksum command verifies bytes only; it does not establish publisher identity or image compatibility. Put the actual image path/hash in your local configuration.

The generated sequence imports that disk into a new VM, attaches a cloud-init drive, converts it to a template, then makes a full clone for the runner. Review the preview against `qm help` on your installed version before manually executing it. Verify free IDs and capacity immediately before execution. Do not rerun a partially completed sequence blindly: inspect the recorded IDs and disk attachments first. This chapter has no automated rollback or cleanup command.

The preview uses a serial console, VirtIO SCSI and cloud-init SSH bootstrap. These settings follow the [Proxmox cloud-init guide](https://github.com/proxmox/pve-docs/blob/master/qm-cloud-init.adoc); validate compatibility with your chosen image and installed release. Consult [Proxmox VM documentation](https://github.com/proxmox/pve-docs/blob/master/qm.adoc) for the guest hardware configuration. References checked December 24, 2026; no installed-release command execution is claimed here.

## Verify the runner

Supply only the intended guest **public** SSH key to cloud-init. Keep the workstation's administrative private key off the runner. Discover the actual guest address through your DHCP server or guest console, verify the SSH host key through that trusted console, and connect as the configured guest user. Do not disable host-key checking or guess the address.

Inside the guest:

```sh
hostname
cloud-init status --wait
ip -br address
lsblk
```

Check that initialization completed, the intended network is usable and disk/root-filesystem growth succeeded. Install Node 24 or newer using a verified distribution suitable for your guest, copy this companion folder into the guest, and run:

```sh
node --version
npm run runner
npm test
```

Save the real hostname, VM ID, node, discovered address, image provenance, template ID, disk size and command results. Verify a clone boots and accepts the intended SSH identity before treating the template as a reusable base. If later chapters require a guest agent, install and verify it in the base guest before preparing that template; the preview does not pretend that enabling a host-side flag installs guest packages.

The first runner is bootstrapped manually because the harness cannot create the machine on which it must initially run. Dedicated API credentials and certificate trust arrive in chapter 2. The tests here establish configuration and preview behavior only, not successful deployment or management connectivity.

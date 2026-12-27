# Talk to Proxmox from TypeScript

Companion to [Lab Agent 02, issue #5](https://github.com/tenthirtyone/rtfm_ai/issues/5). The read-only client and local HTTPS integration tests are implemented. Real lab identity setup, installed-release permission verification and video production remain pending.

## Run without a lab

Use Node 24 or newer and the `openssl` command. There are no npm dependencies.

```sh
npm run demo
npm test
```

The fixture generates a short-lived self-signed certificate and disposable private key in a temporary directory, binds HTTPS to loopback, and serves synthetic inventory. It removes its temporary files and stops its own server afterwards. No Proxmox address, account or credential is used. The demo shows a successful trusted connection, a missing-trust failure, an invalid-token 401 and a restricted-token 403. Tests additionally check hostname mismatch, redirects, malformed data, timeout and response-size limits.

These are real TLS/HTTP requests to a synthetic service. They prove the client's handling, not the behavior of a real Proxmox ACL. A fixture token named `restricted` is deliberately programmed to return 403.

## Configure actual read-only access

Have the lab administrator create a dedicated user and privilege-separated API token using the installed Proxmox UI. Grant only the required inventory privileges at the intended paths to **both** the user and token. Record their expiration and scope. Verify endpoint requirements in your installed API viewer before selecting the ACLs; this companion does not assume a universal role grants every inventory field. Keep the token secret outside recordings, prompts and Git.

Proxmox's [user-management documentation](https://github.com/proxmox/pve-docs/blob/master/pveum.adoc) describes the authorization header and how privilege-separated token access intersects the user's permissions. The fixture and client use that header format. Documentation checked December 24, 2026; it is not proof of the exact behavior of an older installed release.

Obtain the public CA certificate through a trusted administrator connection. Use an API hostname covered by the server certificate and configure DNS/resolution to reach the intended node. CA trust and hostname matching are separate requirements. Do not work around either by disabling verification.

```sh
cp .env.example .env
# Edit .env with the verified HTTPS origin, token ID, secret and CA file path.
chmod 600 .env
npm run inventory
```

`PVE_TOKEN_ID` has the form `user@realm!tokenname`. `PVE_TOKEN_SECRET` is the secret value only. `PVE_URL` is an HTTPS origin such as `https://pve.example.test:8006`, with no path or credentials. The hostname in the example is a placeholder, not a real service. `PVE_CA_FILE` is a PEM public certificate bundle, never a private key; if omitted, Node's normal trust configuration applies. A supplied `ca` explicitly selects the certificate trust bundle for this connection.

`.env` is ignored by the repository. The client does not log tokens, request headers or server error bodies. It does not follow redirects. Errors report trust, hostname, connection, HTTP or data-contract failures without echoing credentials.

## Follow the request

`cli.ts` loads configuration and calls `inventory()`. `client.ts` sends only these GET requests:

- `/api2/json/nodes`
- `/api2/json/cluster/resources?type=vm`

The transport unwraps the `{ "data": ... }` envelope. Runtime validators check the fields consumed by the application, then project node names/status and guest IDs/nodes/types plus available names/status/template flags. Other API fields stay out of the displayed result. These are deliberately narrow interfaces, not a full Proxmox API schema.

Compare the output with the Proxmox UI using an administrator's known inventory. **An empty or partial list can reflect limited visibility; it does not establish that the lab is empty.** Some permission failures may filter results rather than return 403. Do not invent a denied-write demonstration by trying a mutation with an uncertain token. Verify the selected token's effective privileges and use an administrator-approved, non-mutating denial check appropriate to the installed API. This chapter exposes no write method.

Record the installed version, relevant API schemas, selected ACL scope, successful inventory comparison and any real denial evidence separately. Until those checks run, the real permission demonstration remains unverified.

The client's 10-second deadline and 1 MB response cap keep failures bounded. Large installations may need a deliberately revised cap; silently truncating inventory would be incorrect. TLS verification is explicitly enabled even if the surrounding environment attempts to relax its defaults.

Next: chapter 3 separates the skill's instructions, declared tool schema and executable inventory function.

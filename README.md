# NetSuite Metadata CLI

A command line tool for fetching record metadata from NetSuite using the REST metadata catalog API.

Companion to [suiteql-cli](https://github.com/KyleJonesWinsted/suiteql-cli) and works the same way: multiple nicknamed accounts, browser-based OAuth 2.0 login, and the most recently used account is remembered automatically.

## Installation

```bash
npm install -g ns-metadata-cli
```

This adds a new `nsmeta` command to your PATH.

```bash
nsmeta -help
```

## Usage

Run without a record type to list every record type available in the account, or pass one or more record types with `-r` to get their field metadata.

You can manually choose an account with `-a`, or the tool will automatically remember which account was used most recently. Account names can be anything you would like.

Metadata can be output as a field table (default), CSV (`-csv`), the raw JSON Schema (`-json`), or an OpenAPI 3.0 document (`-openapi`).

Authentication into NetSuite is accomplished in the browser via OAuth 2.0. You must have the OAuth 2.0 feature enabled in your account under Setup -> Company -> Enable Features -> SuiteCloud. Your role must also have the following permissions:

- Setup -> REST Web Services
- Setup -> Log in using OAuth 2.0 Access Tokens

### Integration Record Setup

This tool uses its own integration record (separate from suiteql-cli). To create it, in any one of your accounts go to Setup -> Integration -> Manage Integrations -> New and configure:

- **Name:** NS Metadata CLI
- **Token-Based Authentication:** unchecked
- **OAuth 2.0:** check **Authorization Code Grant** and **Public Client** (enables PKCE, no client secret)
- **Scope:** check **REST Web Services**
- **Redirect URI:** `http://localhost:4001`

Save the record and copy the **Client ID** shown at the bottom of the confirmation page (it is only displayed once), then set it as `INTEGRATION_CLIENT_ID` in `src/auth.ts` and rebuild.

The integration only needs to be created once. When you log in to your other accounts, NetSuite provisions the integration record there automatically. Some account administrators may limit access to new integrations; if this is the case, speak to your NetSuite account admin about enabling the "NS Metadata CLI" integration record.

### Examples

List all record types in an account:
```bash
nsmeta -a production
```

View the fields of a record type as a table:
```bash
nsmeta -a production -r salesorder
```

Write the fields of a record type to a CSV file:
```bash
nsmeta -r salesorder -csv > salesorder-fields.csv
```

Save the raw JSON Schema of a record type:
```bash
nsmeta -r salesorder -json > salesorder-schema.json
```

Generate an OpenAPI 3.0 document for several record types:
```bash
nsmeta -r customer,salesorder,invoice -openapi > netsuite-api.json
```

### Arguments

| Flag     | Definition                                                                                        |
| -------- | ------------------------------------------------------------------------------------------------- |
| -help    | View a full list of arguments                                                                     |
| -a       | Account nickname to fetch metadata from. If none is provided, the last used account will be used  |
| -r       | Record type(s) to fetch metadata for. Multiple types can be comma-separated                       |
| -csv     | Outputs the field table or record type list as CSV. Default output is a table                    |
| -json    | Outputs the raw JSON Schema (or the record type list) as JSON. Default output is a table          |
| -openapi | Outputs an OpenAPI 3.0 document for the record type(s)                                            |
| -list    | Lists all accounts and their expiration status                                                    |
| -reset   | Removes all account authentication data.                                                          |

## Development

```bash
npm install
npm run build
node dist/index.js -help
```

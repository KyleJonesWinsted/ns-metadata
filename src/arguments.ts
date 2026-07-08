import { getAllAccountInfo, resetAllAccountInfo } from "./storage";

export const argumentFlags = {
    account: '-a',
    record: '-r',
}

export enum OutputType {
    table,
    csv,
    json,
    openapi,
}

export type Args = {
    account: string | undefined,
    records: string[],
    outputType: OutputType,
    includeDescriptions: boolean,
}

export async function parseArguments(): Promise<Args> {
    if (process.argv.includes('-reset')) {
        await resetAllAccountInfo();
        console.error('All accounts have been removed.');
        return process.exit(0);
    }
    if (process.argv.includes('-list')) {
        await printAccounts();
        return process.exit(0);
    }
    if (process.argv.includes('-help')) {
        console.log(usageString);
        return process.exit(0);
    }
    const record = parseArgument(argumentFlags.record);
    const records = record ? record.split(',').map((r) => r.trim()).filter(Boolean) : [];
    return {
        account: parseArgument(argumentFlags.account),
        records,
        outputType: getOutputType(),
        includeDescriptions: process.argv.includes('-desc'),
    }
}

async function printAccounts(): Promise<void> {
    const allAccounts = await getAllAccountInfo();
    const now = new Date();
    const data = Object.entries(allAccounts).map(([name, info]) => ({
        Name: name,
        Account: info.realm,
        'Is Expired': new Date(info.expirationDate) < now,
    }));
    data.sort((a, b) => a.Account.localeCompare(b.Account));
    console.table(data);
}

function getOutputType(): OutputType {
    let outputType = OutputType.table;
    if (process.argv.includes('-csv')) {
        outputType = OutputType.csv;
    }
    if (process.argv.includes('-json')) {
        outputType = OutputType.json;
    }
    if (process.argv.includes('-openapi')) {
        outputType = OutputType.openapi;
    }
    return outputType;
}

function parseArgument(flag: string): string | undefined {
    const index = process.argv.findIndex(arg => arg === flag);
    if (index < 0 || index + 1 >= process.argv.length) {
        return;
    }
    return process.argv[index + 1];
}

function getVersion(): string {
    try {
        return require('../package.json').version;
    } catch {
        return 'unknown';
    }
}

export const usageString = `
NS Metadata CLI v${getVersion()}

Usage:

    nsmeta [-a account] [-r recordtype] [-desc] [-csv | -json | -openapi]

    -help     View a full list of arguments

    -a        Account nickname to fetch metadata from.
              If none is provided, the last used account will be used

    -r        Record type(s) to fetch metadata for (e.g. salesorder).
              Multiple types can be comma-separated (e.g. customer,salesorder).
              If none is provided, all available record types are listed

    -desc     Includes field descriptions in the field table.
              Descriptions are truncated in table output; use -csv
              for the full text

    -csv      Outputs the field table or record type list as CSV.
              Default output is a table

    -json     Outputs the raw JSON Schema for the record type(s), or the
              full record type list as JSON. Default output is a table

    -openapi  Outputs an OpenAPI 3.0 document for the record type(s)

    -list     Lists all accounts and their expiration status

    -reset    Removes all account authentication data.

Examples:

    List all record types:            nsmeta -a production
    Field table for a record:         nsmeta -a production -r salesorder
    Fields with descriptions as CSV:  nsmeta -r salesorder -desc -csv
    Raw JSON Schema for a record:     nsmeta -r salesorder -json > salesorder.json
    OpenAPI doc for multiple records: nsmeta -r customer,salesorder -openapi > api.json
`;

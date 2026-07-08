#!/usr/bin/env node

import { OutputType, parseArguments } from "./arguments";
import { AuthInfo, fetchAccessToken, fetchAuthCode, refreshAccessToken } from "./auth";
import { encodeCsv } from "./csv-encode";
import { fetchOpenApi, fetchRecordSchema, fetchRecordTypes, FieldRow, schemaToFieldTable } from "./metadata";
import { getAccountInfo, storeAccountInfo, updateLastUsed } from "./storage";

(async () => {

    const args = await parseArguments();
    let accountInfo = await getAccountInfo(args.account);
    let isNewToken = false;
    let deferredStorage = undefined;
    if (accountInfo && new Date(accountInfo?.expirationDate) < new Date()) {
        isNewToken = true;
        try {
            accountInfo = await refreshAccessToken(accountInfo);
        } catch {
            const response = await fetchAuthCode(accountInfo.accountId);
            accountInfo = await fetchAccessToken(response);
        }
        deferredStorage = storeAccountInfo(accountInfo, args.account);
    }
    if (!accountInfo) {
        isNewToken = true;
        const response = await fetchAuthCode();
        accountInfo = await fetchAccessToken(response);
        deferredStorage = storeAccountInfo(accountInfo, args.account);
    }

    if (!isNewToken) {
        deferredStorage = updateLastUsed(accountInfo);
    }

    if (args.outputType === OutputType.openapi) {
        const doc = await fetchOpenApi(accountInfo, args.records);
        await deferredStorage;
        return console.log(JSON.stringify(doc));
    }

    if (args.records.length < 1) {
        const recordTypes = await fetchRecordTypes(accountInfo);
        await deferredStorage;
        if (args.outputType === OutputType.json) {
            return console.log(JSON.stringify(recordTypes));
        }
        const rows = recordTypes.map((name) => ({ 'Record Type': name }));
        if (args.outputType === OutputType.csv) {
            return process.stdout.write(encodeCsv(rows));
        }
        return console.table(rows);
    }

    const schemas = await fetchAllSchemas(accountInfo, args.records);

    await deferredStorage;

    if (args.outputType === OutputType.json) {
        if (args.records.length === 1) {
            return console.log(JSON.stringify(schemas[args.records[0]]));
        }
        return console.log(JSON.stringify(schemas));
    }

    if (args.outputType === OutputType.csv) {
        const rows = Object.entries(schemas).flatMap(([recordType, schema]) =>
            schemaToFieldTable(schema, args.includeDescriptions).map((row) => args.records.length > 1 ? { Record: recordType, ...row } : row)
        );
        return process.stdout.write(encodeCsv(rows));
    }

    for (const [recordType, schema] of Object.entries(schemas)) {
        if (args.records.length > 1) {
            console.log('\n' + recordType);
        }
        console.table(schemaToFieldTable(schema, args.includeDescriptions).map(truncateDescription));
    }

})();

function truncateDescription(row: FieldRow): FieldRow {
    const description = row.Description;
    if (!description || description.length <= 60) {
        return row;
    }
    const codePoints = [...description];
    if (codePoints.length <= 60) {
        return row;
    }
    return { ...row, Description: codePoints.slice(0, 59).join('') + '…' };
}

async function fetchAllSchemas(accountInfo: AuthInfo, recordTypes: string[]) {
    const entries = await Promise.all(recordTypes.map(async (recordType) => {
        const schema = await fetchRecordSchema(accountInfo, recordType);
        return [recordType, schema] as const;
    }));
    return Object.fromEntries(entries);
}

import { AuthInfo } from "./auth";

export async function fetchRecordTypes(authInfo: AuthInfo): Promise<string[]> {
    const data = await fetchMetadata(authInfo, 'metadata-catalog');
    const items: Array<{ name: string }> = data.items ?? [];
    return items.map((item) => item.name).sort();
}

export async function fetchRecordSchema(authInfo: AuthInfo, recordType: string): Promise<RecordSchema> {
    return await fetchMetadata(authInfo, `metadata-catalog/${encodeURIComponent(recordType.toLowerCase())}`, 'application/schema+json');
}

export async function fetchOpenApi(authInfo: AuthInfo, recordTypes: string[]): Promise<any> {
    const select = recordTypes.map((t) => t.toLowerCase()).join(',');
    const path = 'metadata-catalog' + (select ? `?select=${encodeURIComponent(select)}` : '');
    return await fetchMetadata(authInfo, path, 'application/swagger+json');
}

export function schemaToFieldTable(schema: RecordSchema, includeDescriptions = false): FieldRow[] {
    const rows = Object.entries(schema.properties ?? {}).map(([name, prop]) => ({
        Field: name,
        Type: describeType(prop),
        Label: decodeHtmlEntities(prop.title ?? ''),
        ...(includeDescriptions ? { Description: decodeHtmlEntities(prop.description ?? '') } : {}),
    }));
    rows.sort((a, b) => a.Field.localeCompare(b.Field));
    return rows;
}

function describeType(prop: SchemaProperty): string {
    if (prop.$ref) {
        return refName(prop.$ref);
    }
    if (prop.type === 'array') {
        return `array<${prop.items ? describeType(prop.items) : 'any'}>`;
    }
    if (prop.oneOf) {
        return prop.oneOf.map(describeType).join(' | ');
    }
    if (prop.enum) {
        return `enum(${prop.enum.join(', ')})`;
    }
    if (prop.format) {
        return `${prop.type} (${prop.format})`;
    }
    if (prop.type === 'object' && prop.properties) {
        const keys = Object.keys(prop.properties).filter((key) => key !== 'links');
        const shown = keys.slice(0, 4);
        const more = keys.length - shown.length;
        return `object {${shown.join(', ')}${more > 0 ? `, +${more} more` : ''}}`;
    }
    return prop.type ?? 'unknown';
}

const NAMED_ENTITIES = new Map(Object.entries({
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
}));

function decodeHtmlEntities(s: string): string {
    return s.replace(/&(?:#([0-9]+)|#[xX]([0-9a-fA-F]+)|([a-zA-Z]+));/g, (match, dec, hex, name) => {
        if (name !== undefined) {
            return NAMED_ENTITIES.get(name) ?? match;
        }
        const codePoint = hex !== undefined ? parseInt(hex, 16) : parseInt(dec, 10);
        return codePoint <= 0x10FFFF ? String.fromCodePoint(codePoint) : match;
    });
}

function refName(ref: string): string {
    const parts = ref.split('/');
    return parts[parts.length - 1];
}

async function fetchMetadata(authInfo: AuthInfo, path: string, accept?: string): Promise<any> {
    const baseUrl = new URL(`https://${authInfo.accountId}.suitetalk.api.netsuite.com/services/rest/record/v1/${path}`);
    const headers: Record<string, string> = {
        Authorization: 'Bearer ' + authInfo.access,
    };
    if (accept) {
        headers.Accept = accept;
    }
    const response = await fetch(baseUrl, { headers });
    const data = await response.json();
    if (response.status !== 200) {
        const detail = (<ErrorResponse>data)['o:errorDetails']?.[0]?.detail ?? (<ErrorResponse>data).title;
        console.error('Error fetching metadata: ' + detail);
        process.exit(1);
    }
    return data;
}

export type FieldRow = {
    Field: string;
    Type: string;
    Label: string;
    Description?: string;
}

export type RecordSchema = {
    type: string;
    properties: Record<string, SchemaProperty>;
    [key: string]: any;
}

type SchemaProperty = {
    title?: string;
    type?: string;
    format?: string;
    enum?: string[];
    $ref?: string;
    items?: SchemaProperty;
    oneOf?: SchemaProperty[];
    properties?: Record<string, SchemaProperty>;
    [key: string]: any;
}

type ErrorResponse = {
    type: string;
    title: string;
    status: number;
    "o:errorDetails": Array<{
        detail: string;
        "o:errorCode": string;
    }>;
}

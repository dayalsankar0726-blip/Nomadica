import React from 'react';

interface JsonLdProps {
  schema: unknown;
}

/**
 * Search-engine data for a page. Titles in it are typed by staff, so "<" is escaped:
 * without that, a title containing "</script>" could end this tag and run code on the website.
 */
export function jsonLdHtml(schema: unknown): string {
  return JSON.stringify(schema)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export default function JsonLd({ schema }: JsonLdProps) {
  if (!schema) return null;
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdHtml(schema) }} />;
}

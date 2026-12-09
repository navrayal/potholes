// Turns an upload request into the row that gets saved. Plain TypeScript with
// no Deno imports, so the site's test runner can check it too.

// Every new report starts with one hit: the reporter's own
export const START_VOTES = 1;

// Photos must come from the site's own Cloudinary account (the cloud name is public)
export const CLOUDINARY_PREFIX = 'https://res.cloudinary.com/ds6namwt8/image/upload/';

export type PotholeRow = {
  image_url: string;
  location: string;
  severity: unknown;
  votes: number;
  created_at: string;
};

export function isOwnCloudinaryUrl(url: unknown): url is string {
  return typeof url === 'string' && url.startsWith(CLOUDINARY_PREFIX) && url.length > CLOUDINARY_PREFIX.length;
}

// The row to insert, or an error message. Votes and date are always set here,
// whatever the caller sent.
export function buildRow(body: any, now: Date = new Date()): { row: PotholeRow } | { error: string } {
  const { image_url, location, severity } = body ?? {};
  if (!image_url || !location || severity === undefined) {
    return { error: 'Missing required fields: image_url, location, severity' };
  }
  if (!isOwnCloudinaryUrl(image_url)) {
    return { error: 'The photo must be uploaded through the site.' };
  }
  return {
    row: {
      image_url,
      location: typeof location === 'object' ? JSON.stringify(location) : location,
      severity,
      votes: START_VOTES,
      created_at: now.toISOString()
    }
  };
}

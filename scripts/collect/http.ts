export type Fetch = typeof globalThis.fetch;
export const START_YEAR = 2011;

const AGENT = process.env.SEC_USER_AGENT ?? 'bitcoin-data-collector/1.0';

export async function get(fetch: Fetch, url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'user-agent': AGENT }, signal: AbortSignal.timeout(60_000) });
      if (res.ok) return res;
      if (res.status < 500 && res.status !== 429) throw new Fatal(`${res.status} from ${new URL(url).host}`);
      throw new Error(`${res.status} from ${new URL(url).host}`);
    } catch (e) {
      if (e instanceof Fatal || attempt === 3) throw e;
      await new Promise((r) => setTimeout(r, attempt * 2000));
    }
  }
}
class Fatal extends Error {}

export const getText = async (f: Fetch, url: string) => (await get(f, url)).text();
export const getJson = async (f: Fetch, url: string): Promise<unknown> => (await get(f, url)).json();

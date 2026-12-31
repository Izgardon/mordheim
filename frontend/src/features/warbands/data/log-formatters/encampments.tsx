import { payloadOf, stop, type LogFormatter } from "./badges";

type EncampmentPayload = { encampment?: string; message?: string };

/** An encampment taken, lost, razed or given up: the server's own line ("Took Tavern from Rats."). */
const encampmentLine: LogFormatter = (log) => {
  const payload = payloadOf<EncampmentPayload>(log);
  return (
    <span>{stop(payload.message || `${payload.encampment || "An encampment"} changed hands`)}</span>
  );
};

/** Who holds the campaign's encampments (William, 24 Nov 2026). */
export const ENCAMPMENT_FORMATTERS: Record<string, LogFormatter> = {
  "encampment:taken": encampmentLine,
  "encampment:lost": encampmentLine,
  "encampment:razed": encampmentLine,
  "encampment:given_up": encampmentLine,
};

type DistrictPayload = { district?: string; message?: string };

/** A map district taken, lost or given up: the server's own line ("Took Middle Bridge."). */
const districtLine: LogFormatter = (log) => {
  const payload = payloadOf<DistrictPayload>(log);
  return (
    <span>{stop(payload.message || `${payload.district || "A district"} changed hands`)}</span>
  );
};

/** Who holds the campaign map's districts (William, 30 Nov 2026). */
export const MAP_FORMATTERS: Record<string, LogFormatter> = {
  "map:taken": districtLine,
  "map:lost": districtLine,
  "map:given_up": districtLine,
};

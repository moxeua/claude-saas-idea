/** The clock most people of a place live by. */
const HOME: Record<string, string> = {
  GB: "Europe/London", IE: "Europe/Dublin", NZ: "Pacific/Auckland",
  "CA-AB": "America/Edmonton", "CA-BC": "America/Vancouver", "CA-MB": "America/Winnipeg", "CA-NB": "America/Moncton", "CA-NL": "America/St_Johns", "CA-NS": "America/Halifax", "CA-NT": "America/Edmonton", "CA-NU": "America/Iqaluit", "CA-ON": "America/Toronto", "CA-PE": "America/Halifax", "CA-QC": "America/Toronto", "CA-SK": "America/Regina", "CA-YT": "America/Whitehorse",
  "AU-ACT": "Australia/Sydney", "AU-NSW": "Australia/Sydney", "AU-NT": "Australia/Darwin", "AU-QLD": "Australia/Brisbane", "AU-SA": "Australia/Adelaide", "AU-TAS": "Australia/Hobart", "AU-VIC": "Australia/Melbourne", "AU-WA": "Australia/Perth",
  "US-AK": "America/Anchorage", "US-AZ": "America/Phoenix", "US-HI": "Pacific/Honolulu", "US-ID": "America/Boise", "US-IN": "America/Indiana/Indianapolis", "US-MI": "America/Detroit",
};
for (const [zone, states] of [["America/Chicago", "AL AR IA IL KS LA MN MO MS ND NE OK SD TN TX WI"], ["America/Denver", "CO MT NM UT WY"], ["America/Los_Angeles", "CA NV OR WA"], ["America/New_York", "CT DC DE FL GA KY MA MD ME NC NH NJ NY OH PA RI SC VA VT WV"]] as const) for (const s of states.split(" ")) HOME[`US-${s}`] = zone;

/** Null where a place has more than one clock and nothing says which, so the computer's own clock is the better guess. */
export const homeZone = (country: string, region: string): string | null => HOME[region ? `${country}-${region}` : country] ?? null;
/** States and provinces where a part of the people live by another clock. */
export const splitZone = (country: string, region: string): boolean => ({ US: "AK FL ID IN KS KY MI ND NE OR SD TN TX", CA: "BC NU ON QC", AU: "" })[country]?.split(" ").includes(region) ?? false;

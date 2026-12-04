import { callApi } from "@/lib/api-client";
import { listPeopleContract } from "@/lib/schemas/people";

// What the team and task pages add to the contract client (WS-160): their other calls use
// `callApi` with their contracts.

/** How many people a search offers at most. */
export const SEARCH_LIMIT = 20;

/** People whose name starts with `q` (WT-03 decision 17), for the team and task pages. */
export function searchPeople(q: string) {
  return callApi(listPeopleContract, { query: { q, limit: SEARCH_LIMIT } });
}

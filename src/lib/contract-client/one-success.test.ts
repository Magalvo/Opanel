import { describe, expect, it } from "vitest";
import { z } from "zod";

import type { EndpointContract } from "@/lib/openapi/contract";
import { contracts } from "@/lib/openapi/contracts";

import { successResponse } from "./core";

// The contract client parses a success with the contract's one `2xx` entry (WT-17 decision
// 3, WS-159 test 3): a contract with two would leave it guessing.

describe("successResponse", () => {
  it("finds exactly one 2xx entry in every contract", () => {
    const failing = contracts.filter((contract) => {
      try {
        successResponse(contract);
        return false;
      } catch {
        return true;
      }
    });

    expect(contracts.length).toBeGreaterThan(0);
    expect(failing.map(({ method, path }) => `${method} ${path}`)).toEqual([]);
  });

  it("refuses a contract with two 2xx entries, or none", () => {
    const base = {
      method: "post",
      path: "/api/v1/things",
      summary: "Things",
      access: { kind: "authenticated" },
    } satisfies Omit<EndpointContract, "responses">;
    const two: EndpointContract = {
      ...base,
      responses: {
        200: { description: "Found.", schema: z.object({}) },
        201: { description: "Made.", schema: z.object({}) },
      },
    };
    const none: EndpointContract = {
      ...base,
      responses: { 404: { description: "None.", problem: true } },
    };

    expect(() => successResponse(two)).toThrow("POST /api/v1/things has 2 success responses");
    expect(() => successResponse(none)).toThrow("POST /api/v1/things has 0 success responses");
  });
});

import { describe, expect, it } from "vitest";
import { SOAPTRACK_FORMAT, soaptrackSchema } from "./index";

describe("soaptrack schema", () => {
  it("declares the soaptrack format", () => {
    expect(soaptrackSchema.properties.format.const).toBe(SOAPTRACK_FORMAT);
  });

  it("requires the core track sections", () => {
    expect(soaptrackSchema.required).toEqual(
      expect.arrayContaining([
        "format",
        "formatVersion",
        "metadata",
        "scene",
        "startGrid",
        "route",
        "checkpoints",
        "respawnPoints",
      ]),
    );
  });
});

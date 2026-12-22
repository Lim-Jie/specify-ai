import { describe, expect, it } from "vitest";
import { CreateProjectSchema } from "./create-project.schema";

describe("CreateProjectSchema", () => {
  it.each(["", "  "])("takes %j as localhost", (domain) => {
    expect(CreateProjectSchema.parse({ name: "Acme", domain }).domain).toBe(
      "localhost",
    );
  });

  it("reduces a domain that is given", () => {
    expect(
      CreateProjectSchema.parse({
        name: "Acme",
        domain: "https://www.acme.com/shop",
      }).domain,
    ).toBe("acme.com");
  });

  it("refuses a domain it cannot read", () => {
    expect(
      CreateProjectSchema.safeParse({ name: "Acme", domain: "intranet" })
        .success,
    ).toBe(false);
  });
});

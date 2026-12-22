import { describe, expect, it } from "vitest";
import { CreateProjectSchema } from "./create-project.schema";

describe("CreateProjectSchema", () => {
  it.each(["", "  "])("takes %j as a site on localhost", (siteUrl) => {
    expect(CreateProjectSchema.parse({ name: "Acme", siteUrl }).siteUrl).toBe(
      "http://localhost:3000",
    );
  });

  it("keeps the scheme and host of an address that is given", () => {
    expect(
      CreateProjectSchema.parse({
        name: "Acme",
        siteUrl: "http://www.acme.com/shop",
      }).siteUrl,
    ).toBe("http://www.acme.com");
  });

  it("refuses an address it cannot read", () => {
    expect(
      CreateProjectSchema.safeParse({ name: "Acme", siteUrl: "intranet" })
        .success,
    ).toBe(false);
  });
});

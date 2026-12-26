import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createAddressRedactor,
  createPageRedactor,
  withoutPageSecrets,
} from "./page-redactor.js";

const SECRET = "4f1a9c0be27d";

function visit(href: string, loadedAt = href) {
  const performance = { getEntriesByType: () => [{ name: loadedAt }] };
  const history = { pushState: vi.fn(), replaceState: vi.fn() };
  vi.stubGlobal("window", { location: { href }, performance, history });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("createPageRedactor", () => {
  it("has nothing to do while the page has had no secret in its address", () => {
    visit("https://shop.example/product?code=A1#care");
    expect(createPageRedactor()()).toBeNull();
  });

  it.each([
    ["a hidden field", SECRET, "[redacted]"],
    [
      "a link to another page",
      `https://app.example/register?token=${SECRET}`,
      "https://app.example/register?token=[redacted]",
    ],
    [
      "a request that reports the visit",
      `/collect?dl=${encodeURIComponent(`/reset?token=${SECRET}`)}`,
      `/collect?dl=${encodeURIComponent("/reset?token=")}[redacted]`,
    ],
  ])("hides the secret in %s", (_name, text, safe) => {
    visit(`https://app.example/reset?token=${SECRET}&step=2`);
    expect(createPageRedactor()()?.(text)).toBe(safe);
  });

  it("hides a short secret with the query it stands in, and leaves the word alone", () => {
    visit("https://app.example/reset?token=abc&step=2#code=xyz");
    expect(
      createPageRedactor()()?.('"/reset?token=abc&step=2#top" and abc'),
    ).toBe('"/reset?token=%5Bredacted%5D&step=2#top" and abc');
  });

  it("still knows a secret the site has taken off its address", () => {
    visit(`https://app.example/callback?code=${SECRET}`);
    const redactor = createPageRedactor();
    redactor();
    visit("https://app.example/home");
    expect(redactor()?.(`code ${SECRET}`)).toBe("code [redacted]");
  });

  it("hides a whole query the same way after the site has changed it", () => {
    visit(`https://app.example/reset?token=${SECRET}&specify`);
    const redactor = createPageRedactor();
    redactor();
    visit(`https://app.example/reset?token=${SECRET}`);
    expect(redactor()?.(`/reset?token=${SECRET}#top`)).toBe(
      "/reset?token=%5Bredacted%5D#top",
    );
  });

  it("knows the secret of the address the page was loaded with", () => {
    visit(
      "https://app.example/home",
      `https://app.example/callback?code=${SECRET}`,
    );
    expect(createPageRedactor()()?.(SECRET)).toBe("[redacted]");
  });

  it.each(["48210573", "sunflower"])(
    "hides %s elsewhere too when its name says it is a secret",
    (secret) => {
      visit(`https://app.example/reset?token=${secret}`);
      expect(createPageRedactor()()?.(`value ${secret}`)).toBe(
        "value [redacted]",
      );
    },
  );

  it("hides all of a secret that starts with another one", () => {
    visit(`https://app.example/#token=${SECRET}&refresh_token=${SECRET}WXYZ`);
    expect(createPageRedactor()()?.(`${SECRET}WXYZ ${SECRET}`)).toBe(
      "[redacted] [redacted]",
    );
  });

  it("knows the secret of another window it is asked about", () => {
    visit("https://app.example/home");
    const redactor = createPageRedactor();
    expect(redactor()).toBeNull();
    const { window: home } = globalThis;
    visit(`https://app.example/invite?token=${SECRET}`);
    const { window: copy } = globalThis;
    vi.stubGlobal("window", home);
    expect(redactor(copy)?.(SECRET)).toBe("[redacted]");
    expect(redactor()?.(SECRET)).toBe("[redacted]");
  });

  it("still knows an old secret after many addresses that carry one", () => {
    visit(`https://app.example/map?token=${SECRET}`);
    const redactor = createPageRedactor();
    redactor();
    for (let x = 0; x < 200; x += 1) {
      visit(`https://app.example/map?token=other-${SECRET}&x=${x}`);
      redactor();
    }
    expect(redactor()?.(`${SECRET} /map?token=other-${SECRET}&x=199`)).toBe(
      "[redacted] /map?token=%5Bredacted%5D&x=199",
    );
  });

  it("keeps the secrets of the load address and of the latest ones only", () => {
    const loadedAt = `https://app.example/?token=${SECRET}`;
    visit(loadedAt);
    const redactor = createPageRedactor();
    redactor();
    for (let x = 1000; x < 2000; x += 1) {
      visit(`https://app.example/map?signature=rolling-${x}`, loadedAt);
      redactor();
    }
    expect(
      redactor()?.(`${SECRET} rolling-1999 rolling-1900 rolling-1000`),
    ).toBe("[redacted] [redacted] [redacted] rolling-1000");
  });

  it("finds a secret with characters JSON escapes inside a JSON text", () => {
    visit(
      `https://app.example/reset?password=${encodeURIComponent('a"b\\c12345\\')}`,
    );
    const redact = createPageRedactor()();
    const text = JSON.stringify({ value: 'a"b\\c12345\\' });
    expect(redact?.(text)).toBe('{"value":"[redacted]"}');
  });

  it("hides the secret in the path of the address, and what repeats it", () => {
    visit(`https://app.example/invite/${SECRET}?team=7`);
    expect(
      createPageRedactor()()?.(
        `https://app.example/invite/${SECRET}#top /join ${SECRET}`,
      ),
    ).toBe("https://app.example/invite/%5Bredacted%5D#top /join [redacted]");
  });

  it("leaves a value alone elsewhere when it is told so", () => {
    visit(`https://app.example/plans?auth=required&token=${SECRET}`);
    const redact = createPageRedactor((value) => value !== "required")();
    expect(redact?.(`required ${SECRET}`)).toBe("required [redacted]");
  });

  it("puts nothing back for a replacement pattern in the address", () => {
    visit("https://app.example/#/$&/x?token=abc");
    expect(createPageRedactor()()?.("#/$&/x?token=abc")).toBe(
      "#/$&/x?token=%5Bredacted%5D",
    );
  });
});

describe("createPageRedactor between two calls", () => {
  /** A page whose address changes as the browser changes it. */
  function openPage(hasNavigation: boolean) {
    const location = { href: "https://app.example/home" };
    const navigation = new EventTarget();
    const go = (_state: unknown, _title: string, href: string) => {
      location.href = href;
      navigation.dispatchEvent(new Event("currententrychange"));
    };
    const page = {
      location,
      performance: {},
      history: { pushState: vi.fn(go), replaceState: vi.fn(go) },
      ...(hasNavigation && { navigation }),
    };
    vi.stubGlobal("window", page);
    return page;
  }

  it.each([
    ["the Navigation API", true],
    ["the history alone", false],
  ])(
    "learns an address that is gone again, with %s",
    (_name, hasNavigation) => {
      const { history } = openPage(hasNavigation);
      const redactor = createPageRedactor();
      expect(redactor()).toBeNull();

      history.pushState(
        null,
        "",
        `https://app.example/callback?code=${SECRET}`,
      );
      history.replaceState(null, "", "https://app.example/home");

      expect(redactor()?.(SECRET)).toBe("[redacted]");
    },
  );

  it("learns a fragment the site takes off through its history", () => {
    const { history, location } = openPage(false);
    const redactor = createPageRedactor();
    redactor();

    location.href = `https://app.example/home#access_token=${SECRET}`;
    history.replaceState(null, "", "https://app.example/home");

    expect(redactor()?.(SECRET)).toBe("[redacted]");
  });

  it("never stands in the way of the site's own navigation", () => {
    const { history, location } = openPage(false);
    const { pushState } = history;
    const redactor = createPageRedactor();
    redactor();
    redactor();
    Object.defineProperty(location, "href", {
      get() {
        throw new Error("No address");
      },
      set: () => undefined,
    });

    history.pushState({ step: 2 }, "", "/checkout");

    expect(pushState).toHaveBeenCalledOnce();
    expect(pushState).toHaveBeenCalledWith({ step: 2 }, "", "/checkout");
    expect(pushState.mock.contexts).toEqual([history]);
  });
});

describe("createAddressRedactor", () => {
  it("hides the secrets of every address it was told of, with no page around", () => {
    const addresses = createAddressRedactor();
    addresses.learn("https://app.example/reset?token=4f1a9c0be27d");
    addresses.learn("https://app.example/invite?invite_token=c81e728d9d4c");
    expect(addresses.redactor()?.("4f1a9c0be27d, c81e728d9d4c")).toBe(
      "[redacted], [redacted]",
    );
  });

  it("has nothing to do for addresses without a secret", () => {
    const addresses = createAddressRedactor();
    addresses.learn("https://shop.example/product?code=A1");
    addresses.learn("not an address");
    expect(addresses.redactor()).toBeNull();
  });
});

describe("withoutPageSecrets", () => {
  const redact = (text: string) => text.replaceAll("token=abc", "token=hidden");

  function snapshot(address: string) {
    const link = { type: 2, tagName: "a", attributes: { href: address } };
    return { type: 2, data: { node: { type: 0, childNodes: [link] } } };
  }

  it("hides the secret in the meta event and in every node of a snapshot", () => {
    const meta = (href: string) => ({ type: 4, data: { href, width: 1 } });
    for (const event of [meta, snapshot]) {
      expect(
        withoutPageSecrets(
          event(`https://shop.example/reset?token=abc#top`),
          redact,
        ),
      ).toEqual(event(`https://shop.example/reset?token=hidden#top`));
    }
  });

  it("changes the texts of an event only, not its names or its numbers", () => {
    const event = {
      type: 3,
      timestamp: 1748210573,
      data: { attributes: { "48210573": "id 48210573", path: "48210573\\" } },
    };
    const digits = (text: string) => text.replaceAll("48210573", "hidden");
    expect(withoutPageSecrets(event, digits)).toEqual({
      ...event,
      data: { attributes: { "48210573": "id hidden", path: "hidden\\" } },
    });
    const withSlash = (text: string) => text.replaceAll("48210573\\", "hidden");
    expect(withoutPageSecrets(event, withSlash).data.attributes.path).toBe(
      "hidden",
    );
  });

  it("passes an event without a secret through as it is", () => {
    const event = snapshot(`https://shop.example/cart?page=2`);
    expect(withoutPageSecrets(event, redact)).toBe(event);
    expect(withoutPageSecrets(event, null)).toBe(event);
  });

  it("passes a value that is not there through", () => {
    expect(withoutPageSecrets(undefined, redact)).toBeUndefined();
    expect(withoutPageSecrets(null, redact)).toBeNull();
  });
});

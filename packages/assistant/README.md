# specify-ai

Click-to-comment feedback and a voice assistant for your staging site.

```text
yoursite.com/?specify  →  type your PIN  →  click anything to comment, or talk
```

**You need a Specify dashboard.** It gives you the project ID and the PINs, and it stores the comments. This package does nothing without one.

## Before you start

In your dashboard, create a project and set its domain to your site's, such as `staging.yoursite.com`. A PIN works on that domain, its subdomains and `localhost`. Anywhere else, the right PIN is refused.

## Install

```bash
npm install specify-ai
```

## React

Place it once, in your root layout. It works in a Next.js server component.

```tsx
import { Specify } from "specify-ai/react";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
        <Specify
          projectId="proj_..."
          apiOrigin="https://your-dashboard.example.com"
        />
      </body>
    </html>
  );
}
```

## JavaScript

```ts
import { init } from "specify-ai";

const specify = init({
  projectId: "proj_...",
  apiOrigin: "https://your-dashboard.example.com",
});
```

To take it off the page later, call `specify.destroy()`.

## Script tag

No install. Your dashboard serves the file.

```html
<script
  src="https://your-dashboard.example.com/specify.js"
  data-project-id="proj_..."
  defer
></script>
```

## Open it

```text
https://yoursite.com/?specify
```

Type your PIN, and the button appears in the corner. Other visitors see nothing.

Voice works over HTTPS or on `localhost`, once it is turned on in the project's settings.

## What it sends

Nothing until somebody types a PIN. After that, each comment sends your dashboard:

- the comment, the element it is about and the page's address
- a screenshot, and a recording of the last moments on the page
- the page's recent console messages and network requests
- the browser, system and window size

Every visitor downloads about 55 KB of JavaScript (gzipped). The voice assistant loads from your dashboard only when somebody starts it.

## Content security policy

If your site sets one, allow your dashboard in `script-src`, `connect-src` and `img-src`, your voice server in `connect-src`, and `'self'` in `frame-src` and `frame-ancestors`: the assistant opens its own copy of the page in a frame. The guide in your dashboard, under **Developer docs**, writes the full list for you.

## Options

| Option      | Script tag        | Default        | What it is                                                                              |
| ----------- | ----------------- | -------------- | --------------------------------------------------------------------------------------- |
| `projectId` | `data-project-id` | Required       | The project ID from your dashboard                                                      |
| `apiOrigin` | `data-api-origin` | Required       | The address of your dashboard                                                           |
| `position`  | `data-position`   | `bottom-right` | `bottom-right`, `bottom-left`, `middle-right`, `middle-left`, `top-right` or `top-left` |
| `color`     | `data-color`      | `#2b7bb5`      | Accent colour                                                                           |

The script tag can leave out `data-api-origin`: it takes the address it was loaded from.

## Licence

[MIT](LICENSE). It includes [code from other projects](THIRD_PARTY_LICENSES.md).

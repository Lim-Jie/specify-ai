# specify-ai

Click-to-comment feedback and a voice assistant for your staging site.

```text
yoursite.com/?specify  →  type your PIN  →  click anything to comment, or talk
```

**You need a Specify dashboard.** It gives you the project ID and the PINs, and it stores the comments. This package does nothing without one.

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

// To take it off the page:
specify.destroy();
```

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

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
- your [custom metadata](#custom-metadata), if you set it

A comment that the assistant writes sends the same, except that:

- it has no recording and no custom metadata
- it has a picture of the page even with `captureScreenshot` set to `false`
- it has the console messages and network requests only when it is about the page the reviewer has open
- it adds what the reviewer asked for in their own words and, for a change tried on the page, the exact values and a picture of the page after it

Every visitor downloads about 55 KB of JavaScript (gzipped). The voice assistant loads from your dashboard only when somebody starts it.

### A talk with the assistant

A talk starts when somebody presses **Talk to AI**, or types a message, starts a new conversation or continues an earlier one under **Chats**. It goes on from page to page until it ends. While it lasts:

- their voice goes to your voice server, which turns it into words by itself, or through a speech provider such as Soniox when it is set up with one
- the words of the talk, spoken or typed, go to Anthropic, whose Claude runs the assistant
- the names of the reviewer and the project, the project's latest open comments, the address of the page the reviewer has open, and the address, text and structure of the pages the assistant reads go to Anthropic too
- the words of the talk go to your dashboard, which keeps the conversation

The assistant's answers are spoken by the voice server, or by a speech provider when it is set up with one. Soniox also gets the project's name and what the assistant says, to hear the words right. The text you mark as private, below, never reaches the assistant.

### Private text

The value of a field is never recorded, and the assistant never reads it. A screenshot can show it. Mark anything else that must stay private with one of two attributes, also where your page repeats what somebody typed, such as a live preview. Each covers the element and everything inside it.

| Attribute            | In the recording              | In the screenshot | The assistant       |
| -------------------- | ----------------------------- | ----------------- | ------------------- |
| `data-specify-mask`  | Its words become `*`          | Shown             | Never gets its text |
| `data-specify-block` | An empty box of the same size | Left out          | Never gets its text |

```html
<p data-specify-mask>Signed in as Siti Aminah</p>
<div data-specify-block><!-- an order history --></div>
```

`data-specify-mask` covers text and the attributes that hold words, such as `alt` or `placeholder`. The pictures the assistant takes show `*` too, and leave out a frame, canvas or video inside. What the recording needs to look right stays: `id`, `class`, `style` and the addresses of images, video, audio and embeds. On `<body>`, it covers all the page shows, but not its title and address. To send no recording at all, set `captureRecording` to `false`.

## Content security policy

If your site sets one, allow your dashboard in `script-src`, `connect-src` and `img-src`, your voice server in `connect-src`, and `'self'` in `frame-src` and `frame-ancestors`: the assistant opens its own copy of the page in a frame. The guide in your dashboard, under **Settings > Developer docs**, writes the full list for you.

## Options

| Option               | Script tag                 | Default        | What it is                                                                              |
| -------------------- | -------------------------- | -------------- | --------------------------------------------------------------------------------------- |
| `projectId`          | `data-project-id`          | Required       | The project ID from your dashboard                                                      |
| `apiOrigin`          | `data-api-origin`          | Required       | The address of your dashboard                                                           |
| `position`           | `data-position`            | `bottom-right` | `bottom-right`, `bottom-left`, `middle-right`, `middle-left`, `top-right` or `top-left` |
| `color`              | `data-color`               | `#2b7bb5`      | Accent colour                                                                           |
| `captureRecording`   | `data-capture-recording`   | `true`         | Sends a recording of the last moments on the page with each comment written by hand     |
| `captureScreenshot`  | `data-capture-screenshot`  | `true`         | Sends a screenshot with each comment written by hand                                    |
| `captureDiagnostics` | `data-capture-diagnostics` | `true`         | Sends the page's recent console messages and network requests with each comment         |
| `narratedRecording`  | `data-narrated-recording`  | `true`         | Lets reviewers record the page with their voice, where the assistant is off             |
| `customMetadata`     | None                       | None           | [Keys and values](#custom-metadata) sent with each comment written by hand              |

The script tag can leave out `data-api-origin`: it takes the address it was loaded from. A switch on the script tag is on unless it reads `false`, as in `data-capture-recording="false"`.

## Custom metadata

Keys and values sent with each comment written by hand, such as the signed-in user or the release. Your team sees them in the dashboard and in the issues it creates in your tracker. Reviewers never see them. Do not send secrets.

```tsx
<Specify
  projectId="proj_..."
  apiOrigin="https://your-dashboard.example.com"
  customMetadata={() => ({ userId: user?.id ?? null, release: "2026.12" })}
/>
```

Pass an object, or a function that is called at each comment so that a value such as the signed-in user stays current. A server component can pass only an object: a function needs a client component. Values are strings, numbers, booleans or `null`. At most 50 keys are kept, keys are cut to 40 characters and values to 500.

## Licence

[MIT](LICENSE). It includes [code from other projects](THIRD_PARTY_LICENSES.md).

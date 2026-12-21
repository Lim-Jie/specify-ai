<script lang="ts">
  import { env } from "$env/dynamic/public";
  import { initSpecify } from "@workspace/widget-svelte";
  import ControlBar from "$lib/ControlBar.svelte";

  let { children } = $props();

  const projectId = env.NEXT_PUBLIC_SPECIFY_API_KEY;
  const apiOrigin = env.NEXT_PUBLIC_SPECIFY_API_ORIGIN;
  if (!projectId || !apiOrigin) {
    throw new Error(
      "Set NEXT_PUBLIC_SPECIFY_API_KEY to a Project ID and NEXT_PUBLIC_SPECIFY_API_ORIGIN to the dashboard, in examples/svelte/.env.local or the environment.",
    );
  }

  // Read at each submission, so a theme switched after init is the one reported.
  // The end-to-end suite flips the `dark` class to prove the value is fresh.
  function readCustomMetadata() {
    return {
      app: "svelte",
      colorScheme: document.documentElement.classList.contains("dark")
        ? "dark"
        : "light",
    };
  }

  initSpecify({
    projectId,
    apiOrigin,
    customMetadata: readCustomMetadata,
  });
</script>

<nav>
  <a href="/">Home</a>
  <a href="/second">Second page</a>
</nav>
<ControlBar />
<main>
  {@render children()}
</main>
